// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { PracticeTest } from '@/features/practice/components/practice-test';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, setup, text } from '../../render';
import { attempt, score, summary } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');

const t = messages.practice;
const screen = setup();
const section = (
    partCode: string,
    changes: Partial<api.TestOverview['sections'][number]> = {},
): api.TestOverview['sections'][number] => ({
    id: `s-${partCode}`,
    partCode,
    skill: partCode.split('_')[0] as 'READING',
    title: null,
    questionCount: 10,
    durationSeconds: null,
    ...changes,
});
const overview = (
    changes: Partial<api.TestOverview> = {},
): api.TestOverview => ({
    id: 't-1',
    aiGenerated: false,
    coverUrl: null,
    examCode: 'VSTEP',
    kind: 'FULL',
    title: 'Chuyến tàu sớm',
    description: null,
    durationSeconds: 9000,
    topic: null,
    difficulty: null,
    publishedAt: '2026-12-20T01:00:00Z',
    skills: ['LISTENING', 'READING', 'WRITING', 'SPEAKING'],
    sections: [
        section('LISTENING_PART_1', { questionCount: 8 }),
        section('LISTENING_PART_2', { questionCount: 12 }),
        section('LISTENING_PART_3', { questionCount: 15 }),
        ...[1, 2, 3, 4].map((n) => section(`READING_PASSAGE_${n}`)),
        section('WRITING_TASK_1', { questionCount: 1 }),
        section('WRITING_TASK_2', { questionCount: 1 }),
        section('SPEAKING_PART_1', { questionCount: 6 }),
    ],
    ...changes,
});
const open = (address = '/practice/t-1') => {
    history.replaceState(null, '', address);
    return screen.render(<PracticeTest id="t-1" />, { id: 'u-1' });
};
const boxes = () => [...document.querySelectorAll('[role=checkbox]')];
const box = (name: string) =>
    boxes().find((b) => b.getAttribute('aria-label') === name) as HTMLElement;
const picked = () =>
    boxes()
        .filter((b) => b.getAttribute('aria-checked') === 'true')
        .map((b) => b.getAttribute('aria-label'));
const start = vi.mocked(api.startAttempt);
const begin = () => button(t.start.start) as HTMLButtonElement;

beforeEach(() => {
    vi.resetAllMocks();
    router.push.mockImplementation(() => {});
    vi.mocked(api.getTest).mockResolvedValue(overview());
    vi.mocked(api.listAttempts).mockResolvedValue({
        data: [],
        meta: { total: 0 },
    });
    start.mockResolvedValue(attempt());
});

it('picks the skill that was filtered, else the first one', async () => {
    await open('/practice/t-1?skill=READING');
    expect(picked()).toEqual([
        'Đọc · Bài đọc 1',
        'Đọc · Bài đọc 2',
        'Đọc · Bài đọc 3',
        'Đọc · Bài đọc 4',
    ]);
    await screen.render(null);
    await open('/practice/t-1?skill=NOPE');
    expect(picked()).toEqual([
        'Nghe · Phần 1',
        'Nghe · Phần 2',
        'Nghe · Phần 3',
    ]);
    expect(text()).not.toContain(messages.content.skill.SPEAKING + ' ·');
    expect(boxes()).toHaveLength(9);
});

it('explains a test that has only speaking', async () => {
    vi.mocked(api.getTest).mockResolvedValue(
        overview({ kind: 'SKILL', sections: [section('SPEAKING_PART_1')] }),
    );
    await open();
    expect(begin()).toBeUndefined();
    expect(text()).toContain(t.start.onlySpeaking);
});

it('starts without a clock, with the chosen parts', async () => {
    await open('/practice/t-1?skill=READING');
    await click(box('Đọc · Bài đọc 1'));
    await click(box('Đọc · Bài đọc 3'));
    await click(box('Đọc · Bài đọc 4'));
    expect(text()).toContain('10 câu');
    await click(begin());
    expect(start.mock.calls[0][0]).toEqual({
        testId: 't-1',
        sectionIds: ['s-READING_PASSAGE_2'],
    });
    expect(router.push).toHaveBeenCalledWith('/attempts/a-1');
});

it('adds up the time of the parts, with the time of the exam for the rest', async () => {
    vi.mocked(api.getTest).mockResolvedValue(
        overview({
            sections: [
                section('LISTENING_PART_1', { durationSeconds: 300 }),
                section('LISTENING_PART_2'),
            ],
        }),
    );
    await open();
    expect(text()).toContain('18 phút');
    await click(document.querySelector<HTMLElement>('[role=switch]')!);
    await click(begin());
    expect(start.mock.calls[0][0].timeLimitSeconds).toBe(300 + 13 * 60);
});

it('never asks for less than the minute the API takes', async () => {
    vi.mocked(api.getTest).mockResolvedValue(
        overview({
            sections: [section('LISTENING_PART_1', { durationSeconds: 30 })],
        }),
    );
    await open();
    await click(document.querySelector<HTMLElement>('[role=switch]')!);
    await click(begin());
    expect(start.mock.calls[0][0].timeLimitSeconds).toBe(60);
});

it('says why it cannot start with nothing chosen', async () => {
    await open();
    await click(t.start.none);
    expect(picked()).toEqual([]);
    expect(begin().disabled).toBe(true);
    expect(text()).toContain(t.start.choose);
    // All three skills offer everything again.
    await click(t.start.all);
    expect(picked()).toHaveLength(3);
});

it('promises an estimated score only for a whole skill that is graded', async () => {
    await open();
    expect(text()).toContain('nên có thêm điểm quy đổi ước tính');
    await click(box('Nghe · Phần 1'));
    expect(text()).not.toContain('nên có thêm điểm quy đổi ước tính');
    vi.mocked(api.getTest).mockResolvedValue(
        overview({
            kind: 'PART',
            examCode: 'VSTEP',
            sections: [section('READING_PASSAGE_1')],
        }),
    );
    await open();
    expect(text()).not.toContain('nên có thêm điểm quy đổi ước tính');
});

it('says that writing is kept but not graded', async () => {
    await open('/practice/t-1?skill=WRITING');
    expect(text()).toContain(t.start.writing);
    expect(text()).toContain('từ 120 từ');
    expect(text()).not.toContain('nên có thêm điểm quy đổi ước tính');
});

it('starts only one attempt for a double click', async () => {
    start.mockReturnValue(new Promise(() => {}));
    await open();
    await click(begin());
    await click(t.start.starting);
    expect(start).toHaveBeenCalledTimes(1);
});

it('says why the test cannot be started, and where to go', async () => {
    start.mockRejectedValue(new ApiError(409, 'TEST_NOT_OPEN'));
    await open();
    await click(begin());
    expect(text()).toContain(messages.errors.TEST_NOT_OPEN);
    expect(button(t.start.others)!.getAttribute('href')).toBe('/practice');
});

it('says how long to wait', async () => {
    start.mockRejectedValue(new ApiError(429, 'RATE_LIMITED', undefined, 42));
    await open();
    await click(begin());
    expect(text()).toContain('42 giây');
    expect(button(t.start.others)).toBeUndefined();
});

it('puts an open attempt first and lists the earlier ones', async () => {
    vi.mocked(api.listAttempts).mockResolvedValue({
        data: [
            summary({ id: 'a-3', status: 'ABANDONED' }),
            summary({ id: 'a-2' }),
            summary({
                id: 'a-1',
                status: 'GRADED',
                submittedAt: '2026-12-15T03:00:00Z',
                scores: [score()],
            }),
        ],
        meta: { total: 3 },
    });
    await open();
    expect(api.listAttempts).toHaveBeenCalledWith({ testId: 't-1', size: 20 });
    expect(button(t.resume)!.getAttribute('href')).toBe('/attempts/a-2');
    expect(text()).toContain('7/10 câu');
    const hrefs = [...document.querySelectorAll('a')].map((a) =>
        a.getAttribute('href'),
    );
    expect(hrefs).toContain('/attempts/a-1/result');
    expect(hrefs.join()).not.toContain('a-3');
});

it('is a page that does not exist for an unknown test', async () => {
    vi.mocked(api.getTest).mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await open();
    expect(text()).toContain(messages.status.notFoundTitle);
});

it('says when AI wrote the test', async () => {
    vi.mocked(api.getTest).mockResolvedValue(overview({ aiGenerated: true }));
    await open();
    expect(text()).toContain(messages.content.source.AI_GENERATED);
});
