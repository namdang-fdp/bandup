// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/speaking/api/speaking';
import { Setup } from '@/features/speaking/components/setup';
import { usePreferences } from '@/features/speaking/utils/preferences';
import { ApiError } from '@/lib/api/errors';
import { apiClient } from '@/lib/api/client';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text } from '../../render';
import { examiner, session } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/speaking/api/speaking');

const t = messages.speaking.setup;
const screen = setup();
const start = vi.mocked(api.startSession);

const part = (id: string, number: number) => ({
    id,
    skill: 'SPEAKING',
    partCode: `SPEAKING_PART_${number}`,
    durationSeconds: null,
    questionCount: 1,
});
const uses = (feature: string, status: string, left = 2) => ({
    feature,
    status,
    quota: 4,
    used: 4 - left,
    resetsAt: '2027-01-25T08:00:00Z',
});

async function open(
    features = [uses('AI_SPEAKING_LIVE', 'AVAILABLE')],
    profile = {},
) {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: { data: { features } },
    });
    await screen.render(<Setup />, { profile });
}

beforeEach(() => {
    vi.resetAllMocks();
    usePreferences.setState({ captions: true, examinerId: null });
    vi.mocked(api.listSpeakingTests).mockResolvedValue([
        { id: 'i-1', title: 'IELTS một', examCode: 'IELTS' },
        { id: 'v-1', title: 'VSTEP một', examCode: 'VSTEP' },
    ] as never);
    vi.mocked(api.getTest).mockImplementation(
        async (id) =>
            ({
                id,
                examCode: id === 'v-1' ? 'VSTEP' : 'IELTS',
                sections: [
                    {
                        ...part('l', 1),
                        skill: 'LISTENING',
                        partCode: 'LISTENING_PART_1',
                    },
                    part(`${id}-1`, 1),
                    part(`${id}-2`, 2),
                    part(`${id}-3`, 3),
                ],
            }) as never,
    );
    vi.mocked(api.listExaminers).mockResolvedValue({
        examiners: [
            examiner(),
            examiner({ id: 'e-2', name: 'Đang dựng', status: 'CONVERTING' }),
        ],
        voices: [],
        left: 4,
    });
    vi.mocked(api.listSessions).mockResolvedValue({
        data: [],
        meta: { page: 0, size: 10, total: 0 },
    });
    start.mockResolvedValue(session());
});

it('starts with the exam of the learner, all parts and the first shared examiner', async () => {
    await open(undefined, { targetExam: 'VSTEP' });
    expect(text()).toContain('Khoảng 12 phút');
    // Who is still in Blender cannot be chosen.
    expect(text()).not.toContain('Đang dựng');
    await click(t.enter);
    expect(start.mock.calls[0][0]).toEqual({
        testId: 'v-1',
        sectionIds: null,
        mode: 'PRACTICE',
        examinerId: 'e-1',
    });
});

it('takes the test of the link, one part, the exam mode and Bu', async () => {
    history.replaceState(null, '', '/speaking?test=i-1');
    await open(undefined, { targetExam: 'VSTEP' });
    await click('Phần 2');
    await click(
        document.querySelector<HTMLElement>('[role=radio][value=EXAM]')!,
    );
    await click(t.bu);
    await click(t.enter);
    expect(start.mock.calls[0][0]).toEqual({
        testId: 'i-1',
        sectionIds: ['i-1-2'],
        mode: 'EXAM',
        examinerId: null,
    });
});

it('says before anything else that the session is recorded', async () => {
    await open();
    expect(text()).toContain('được ghi âm');
    expect(text()).toContain('30 ngày');
    expect(document.querySelector('a[href="/privacy"]')).not.toBeNull();
});

it('lets a free learner try one part', async () => {
    await open([uses('AI_SPEAKING_TRIAL', 'AVAILABLE', 1)]);
    expect(button(t.allParts.replace('{count}', '3'))).toBeUndefined();
    await click(t.enter);
    expect(start.mock.calls[0][0].sectionIds).toEqual(['i-1-1']);
});

it('offers the free part to who has not taken it', async () => {
    await open([uses('AI_SPEAKING_TRIAL', 'CLAIM_REQUIRED', 1)]);
    expect(text()).toContain(t.claimTitle);
    expect((button(t.enter) as HTMLButtonElement).disabled).toBe(true);
});

it('says when new sessions come to who has used all', async () => {
    await open([uses('AI_SPEAKING_LIVE', 'EXHAUSTED', 0)]);
    expect(text()).toContain(t.usedTitle);
    expect(text()).toContain('25/01');
    expect((button(t.enter) as HTMLButtonElement).disabled).toBe(true);
});

it('leads back to a session that is still running', async () => {
    start.mockRejectedValue(
        new ApiError(409, 'SPEAKING_RUNNING', { sessionId: 's-9' }),
    );
    await open();
    await click(t.enter);
    expect(
        document.querySelector('a[href="/speaking/s-9/room"]')?.textContent,
    ).toBe(t.runningBack);
});

it('explains a room that is closed', async () => {
    start.mockRejectedValue(new ApiError(503, 'SPEAKING_UNAVAILABLE'));
    await open();
    await click(t.enter);
    expect(text()).toContain(messages.errors.SPEAKING_UNAVAILABLE);
});

it('shows earlier sessions with their score or why there is none', async () => {
    const row = (id: string, changes: object) => ({
        id,
        testId: 't',
        testTitle: `Buổi ${id}`,
        examCode: 'VSTEP',
        mode: 'EXAM',
        parts: 3,
        status: 'ENDED',
        endReason: 'COMPLETED',
        seconds: 100,
        grading: 'SUCCEEDED',
        score: 6.5,
        maxScore: 10,
        createdAt: '2026-12-26T08:00:00Z',
        ...changes,
    });
    vi.mocked(api.listSessions).mockResolvedValue({
        data: [
            row('a', {}),
            row('b', { grading: null, score: null }),
            row('c', { status: 'LIVE', grading: null, score: null }),
        ],
        meta: { page: 0, size: 10, total: 3 },
    } as never);
    await open();
    const rows = [...document.querySelectorAll('li a')].map((link) => [
        link.getAttribute('href'),
        link.textContent,
    ]);
    expect(rows[0][0]).toBe('/speaking/a');
    expect(rows[0][1]).toContain('6.5/10');
    expect(rows[1][1]).toContain(messages.speaking.history.silent);
    expect(rows[2][0]).toBe('/speaking/c/room');
});
