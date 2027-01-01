// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/speaking/api/speaking';
import { Result } from '@/features/speaking/components/result';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { apiClient } from '@/lib/api/client';
import { button, click, settle, setup, text } from '../../render';
import { answer, session } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/speaking/api/speaking');

const pulse = vi.hoisted(() => ({ open: undefined as string[] | undefined }));
vi.mock('@/lib/control/use-pulse', async (original) => ({
    ...(await original<object>()),
    useFeatures: () => pulse.open,
}));

const t = messages.speaking.result;
const screen = setup();
const get = vi.mocked(api.getSession);
beforeEach(() => {
    vi.resetAllMocks();
    pulse.open = undefined;
    HTMLMediaElement.prototype.play = async () => {};
    HTMLMediaElement.prototype.pause = () => {};
});
const open = async (changes = {}) => {
    get.mockResolvedValue(session(changes));
    await screen.render(<Result id="s-1" />);
};

it('shows the score as an estimate, the criteria and what to fix', async () => {
    await open();
    expect(text()).toContain('6.5/10');
    expect(text()).toContain('ước tính');
    expect(text()).toContain(t.criterion.CONTENT);
    expect(document.querySelector('del')?.textContent).toBe(
        'I live here since',
    );
    // The rest is one click away and not in the way.
    expect(text()).not.toContain(t.incomplete);
    await click(`Giải thích: ${t.estimate}`);
    expect(text()).toContain(t.incomplete);
});

it('opens the reason for the weakest criterion, and the others on a click', async () => {
    await open();
    const row = (name: string) => button(name)!.getAttribute('aria-expanded');
    expect(row(t.criterion.GRAMMAR)).toBe('true');
    expect(row(t.criterion.CONTENT)).toBe('false');
    await click(t.criterion.CONTENT);
    expect(row(t.criterion.CONTENT)).toBe('true');
    expect(row(t.criterion.GRAMMAR)).toBe('false');
});

it('marks unclear words and plays every answer', async () => {
    await open();
    const mark = document.querySelector('mark')!;
    expect(mark.textContent).toBe('live');
    expect(mark.title).toContain('40/100');
    const sound = document.querySelector('audio')!;
    expect(sound.getAttribute('src')).toBeNull();
    await click(`${t.listen}: Where do you live?`);
    expect(sound.getAttribute('src')).toBe('/2.mp3');
    expect(sound.currentTime).toBe(0);
    // The unclear word, a little before it begins.
    await click(
        [...document.querySelectorAll('button')].find(
            (found) => found.textContent === 'live',
        )!,
    );
    expect(sound.currentTime).toBeCloseTo(0.2);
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
    expect(document.querySelectorAll('input[type=range]')).toHaveLength(1);
});

it('names the parts when there are several', async () => {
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
    const parts = [...document.querySelectorAll('h3')].map(
        (title) => title.textContent,
    );
    expect(parts).toEqual(expect.arrayContaining(['Phần 1', 'Phần 2']));
    expect(text()).toContain('Which one?');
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
                    answers: null,
                    weakestTurn: null,
                    readAloud: false,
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
        answers: null,
        weakestTurn: null,
        readAloud: false,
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
    expect(document.querySelector('input[type=range]')).toBeNull();
    expect(button(t.delete)).toBeUndefined();
});

it('says that somebody else’s session does not exist', async () => {
    get.mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await screen.render(<Result id="s-1" />);
    expect(text()).toContain('404');
});

it('puts one phrase or all of them into a deck of the learner', async () => {
    const phrases = [
        { phrase: 'be keen on', meaning: 'rất thích' },
        { phrase: 'in my spare time', meaning: 'lúc rảnh' },
    ];
    vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: { data: [{ id: 'd-1', title: 'Từ của tôi' }] },
    });
    const post = vi
        .spyOn(apiClient, 'post')
        .mockResolvedValue({ data: { data: { id: 'd-2', title: 'Mới' } } });
    const { grading } = session();
    await open({
        grading: {
            ...grading!,
            feedback: { ...grading!.feedback!, phrases },
        },
    });
    await click(t.tab.phrases);
    await click('Lưu “be keen on” vào bộ thẻ');
    await click('Từ của tôi');
    expect(post.mock.calls[0]).toEqual([
        '/decks/d-1/items',
        { items: [expect.objectContaining({ term: 'be keen on' })] },
    ]);
    expect(document.querySelector('a[href="/decks/d-1"]')).not.toBeNull();
    await click('Lưu 2 cụm vào bộ thẻ');
    await click('Bộ mới');
    expect(post.mock.calls[1][0]).toBe('/decks');
    expect(post.mock.calls[1][1]).toMatchObject({
        title: 'Luyện nói: Nói VSTEP',
        items: [{ term: 'be keen on' }, { term: 'in my spare time' }],
    });
    expect(document.querySelector('a[href="/decks/d-2"]')).not.toBeNull();
});

it('prints everything under a name that says what it is', async () => {
    document.title = 'BandUp';
    let name = '';
    vi.stubGlobal('print', () => {
        name = document.title;
        window.dispatchEvent(new Event('afterprint'));
    });
    // A date of this year is written without the year.
    await open({ createdAt: `${new Date().getFullYear()}-06-15T08:00:00Z` });
    await click(t.pdf);
    expect(name).toBe('BandUp Kết quả Nói Nói VSTEP 15-06');
    expect(document.title).toBe('BandUp');
    // What is in the other tabs is in the page too.
    expect(text()).toContain('Where do you live?');
});

it('keeps the grade when the test is gone', async () => {
    await open({ testTitle: null, partCodes: [], fullTest: false });
    expect(text()).toContain('6.5/10');
    expect(text()).toContain(messages.speaking.history.testRemoved);
    expect(button(t.again)).toBeUndefined();
});

it('leads back to the alley when it is open', async () => {
    pulse.open = ['ALLEY'];
    await open();
    expect(button(t.alley)?.getAttribute('href')).toBe('/alley');
});

it('stays where the session is until that is over, or while the alley is closed', async () => {
    pulse.open = ['ALLEY'];
    await open({ status: 'LIVE', endReason: null, grading: null });
    expect(button(t.alley)).toBeUndefined();
    pulse.open = ['ROOMS'];
    await screen.render(<Result id="s-2" />);
    expect(button(t.alley)).toBeUndefined();
});
