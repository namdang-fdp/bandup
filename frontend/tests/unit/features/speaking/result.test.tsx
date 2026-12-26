// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/speaking/api/speaking';
import { Result } from '@/features/speaking/components/result';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text } from '../../render';
import { answer, session } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/speaking/api/speaking');

const t = messages.speaking.result;
const screen = setup();
const get = vi.mocked(api.getSession);
beforeEach(() => vi.resetAllMocks());
const open = async (changes = {}) => {
    get.mockResolvedValue(session(changes));
    await screen.render(<Result id="s-1" />);
};

it('shows the score as an estimate, the criteria and what to fix', async () => {
    await open();
    expect(text()).toContain('6.5/10');
    expect(text()).toContain('ước tính');
    expect(text()).toContain('5 phút 12 giây');
    expect(text()).toContain(t.criterion.CONTENT);
    expect(document.querySelector('del')?.textContent).toBe(
        'I live here since',
    );
    expect(text()).toContain(t.incomplete);
});

it('marks unclear words and plays every answer', async () => {
    await open();
    const mark = document.querySelector('mark')!;
    expect(mark.textContent).toBe('live');
    expect(mark.title).toContain('40/100');
    expect(document.querySelector('audio')?.getAttribute('src')).toBe('/2.mp3');
});

it('separates silence from what nobody could understand', async () => {
    await open({
        answers: [
            answer({ turn: 2, phrases: [] }),
            answer({ turn: 3, phrases: null, recordingUrl: null }),
        ],
    });
    expect(text()).toContain(t.silence);
    expect(text()).toContain(t.unheard);
    expect(document.querySelectorAll('audio')).toHaveLength(1);
});

it('shows one part at a time', async () => {
    await open({
        answers: [
            answer(),
            answer({
                turn: 4,
                partCode: 'SPEAKING_PART_2',
                question: 'Which one?',
            }),
        ],
    });
    expect(text()).not.toContain('Which one?');
    await click('Phần 2');
    expect(text()).toContain('Which one?');
    expect(text()).not.toContain('Where do you live?');
});

it('waits for the grading and then shows it by itself', async () => {
    vi.useFakeTimers();
    try {
        get.mockResolvedValueOnce(
            session({
                grading: {
                    status: 'QUEUED',
                    score: null,
                    maxScore: 10,
                    criteria: [],
                    feedback: null,
                },
            }),
        ).mockResolvedValue(session());
        await screen.render(<Result id="s-1" />);
        expect(text()).toContain(t.gradingTitle);
        await vi.advanceTimersByTimeAsync(3100);
        await settle();
        expect(text()).toContain('6.5/10');
        await vi.advanceTimersByTimeAsync(20_000);
        expect(get).toHaveBeenCalledTimes(2);
    } finally {
        vi.useRealTimers();
    }
});

it('grades again after a failure, for free', async () => {
    const failed = {
        status: 'FAILED' as const,
        score: null,
        maxScore: 10,
        criteria: [],
        feedback: null,
    };
    await open({ grading: failed });
    expect(text()).toContain(t.failedTitle);
    vi.mocked(api.gradeAgain).mockResolvedValue(
        session({ grading: { ...failed, status: 'QUEUED' } }),
    );
    await click(t.gradeAgain);
    expect(text()).toContain(t.gradingTitle);
});

it.each([
    [{ grading: null, measures: null, answers: [] }, t.silentTitle],
    [
        {
            status: 'FAILED' as const,
            endReason: 'BUSY' as const,
            grading: null,
        },
        t.brokenTitle,
    ],
    [{ status: 'LIVE' as const, grading: null }, t.openTitle],
])('explains a session without a score (%#)', async (changes, title) => {
    await open(changes);
    expect(text()).toContain(title);
    expect(text()).not.toContain('6.5');
});

it('deletes the recordings after asking', async () => {
    await open();
    await click(t.delete);
    expect(api.deleteRecordings).not.toHaveBeenCalled();
    get.mockResolvedValue(
        session({
            answers: [answer({ recordingUrl: null, recordingExpiresAt: null })],
        }),
    );
    const confirm = [
        ...document.querySelectorAll('[role=alertdialog] button'),
    ].at(-1);
    await click(confirm as HTMLElement);
    await settle();
    expect(api.deleteRecordings).toHaveBeenCalledWith('s-1');
    expect(document.querySelector('audio')).toBeNull();
    expect(button(t.delete)).toBeUndefined();
});

it('says that somebody else’s session does not exist', async () => {
    get.mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await screen.render(<Result id="s-1" />);
    expect(text()).toContain('404');
});
