// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as analytics from '@/features/analytics/api/analytics';
import * as api from '@/features/practice/api/attempts';
import { Practice } from '@/features/practice/components/practice';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text, write } from '../../render';
import { attempt, summary } from './fixtures';
import { part, paper } from './part-fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
vi.mock('@/features/analytics/api/analytics');

const t = messages.practice;
const screen = setup();
const attempts = vi.mocked(api.listAttempts);
const parts = vi.mocked(api.listParts);
const taken = vi.mocked(api.listTakenParts);

const open = (address = '/practice', targetExam: string | null = 'IELTS') => {
    history.replaceState(null, '', address);
    return screen.render(<Practice />, { id: 'u-1', profile: { targetExam } });
};
const cards = () =>
    [...document.querySelectorAll('article h3 button')].map(
        (card) => card.textContent,
    );
const chip = (name: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button')].find(
        (element) => element.textContent === name,
    )!;

beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    parts.mockResolvedValue([paper('t-2', 'Test 2'), paper('t-1', 'Test 1')]);
    taken.mockResolvedValue([]);
    vi.mocked(api.listReturns).mockResolvedValue([]);
    attempts.mockResolvedValue({ data: [], meta: { total: 0 } });
});
afterEach(() => localStorage.clear());

it.each([
    ['/practice', 'IELTS', 'IELTS'],
    ['/practice', 'VSTEP', 'VSTEP'],
    ['/practice', null, 'IELTS'],
    ['/practice?exam=VSTEP', 'IELTS', 'VSTEP'],
    ['/practice?exam=ALL&skill=NOPE', 'VSTEP', 'VSTEP'],
])('reads %s with the goal %s as %s', async (address, goal, exam) => {
    await open(address, goal);
    expect(parts).toHaveBeenLastCalledWith(exam);
});

it('shows one card for each part until some are chosen', async () => {
    await open('/practice?skill=READING');
    expect(cards()).toHaveLength(4);
    expect(text()).toContain('20 phút');
    // Not which book it is from.
    expect(text()).not.toContain('Test 2');

    await click(chip('Phần 1'));
    await click(chip('Phần 2'));
    expect(cards()).toHaveLength(2);
    expect(cards()[0]).toContain('Phần 1 và 2');
    expect(text()).toContain('40 phút');
    expect(document.querySelector('[role=status]')?.textContent).toBe('2 bài');
    expect(location.search).toContain('parts=1%2C2');
    expect(localStorage.getItem('bandup.parts.IELTS.READING')).toBe('1,2');
});

it('turns the whole skill on and off', async () => {
    await open('/practice?skill=READING');
    await click(chip(t.list.whole));
    expect(location.search).toContain('parts=1%2C2%2C3');
    // Neither test has a third part.
    expect(cards()).toHaveLength(0);
    await click(chip(t.list.whole));
    expect(location.search).not.toContain('parts');
    expect(cards()).toHaveLength(4);
});

it('remembers the parts, and the address wins over that', async () => {
    localStorage.setItem('bandup.parts.IELTS.READING', '1,2');
    await open('/practice?skill=READING');
    expect(cards()).toHaveLength(2);
    await open('/practice?skill=READING&parts=2');
    expect(cards()).toEqual(['Phần 2: Space t-2', 'Phần 2: Space t-1']);
});

it('filters by the kind of question and by name', async () => {
    await open('/practice?skill=READING&type=SHORT_ANSWER');
    expect(cards()).toHaveLength(2);
    await write(
        document.querySelector<HTMLInputElement>('input[type=search]')!,
        'zzz',
    );
    await vi.waitFor(() =>
        expect(text()).toContain(messages.content.list.noMatch),
    );
    await click(messages.content.list.clear);
    expect(cards()).toHaveLength(4);
});

it('names a card after the test when its part has no name', async () => {
    parts.mockResolvedValue([
        {
            ...paper('t-1', 'Test 1'),
            parts: [part('s-1', 'READING_PASSAGE_1', { title: 'Passage 1' })],
        },
    ]);
    await open('/practice?skill=READING');
    expect(cards()).toEqual(['Phần 1: Test 1']);
    expect(text().split('Test 1')).toHaveLength(2);
});

it('puts what was done last, with the score of a single part', async () => {
    taken.mockResolvedValue([
        {
            testId: 't-2',
            partCode: 'READING_PASSAGE_1',
            rawScore: 10,
            maxScore: 13,
            submittedAt: '2026-12-20T01:00:00Z',
        },
    ]);
    await open('/practice?skill=READING');
    expect(cards().at(-1)).toBe('Phần 1: Urban t-2');
    expect(text()).toContain('Đã làm 10/13');
});

it('starts exactly the chosen parts from the dialog', async () => {
    vi.mocked(api.startAttempt).mockResolvedValue(attempt());
    await open('/practice?skill=READING&parts=1');
    await click(document.querySelector<HTMLElement>('article h3 button')!);
    expect(button('Bắt đầu Phần 1')).toBeDefined();
    await click(document.querySelectorAll<HTMLElement>('[role=checkbox]')[1]);
    await click(t.start.timer);
    await click('Bắt đầu Phần 1 và 2');
    expect(vi.mocked(api.startAttempt).mock.calls[0][0]).toEqual({
        testId: 't-2',
        sectionIds: ['t-2-1', 't-2-2'],
        timeLimitSeconds: 2400,
    });
});

it('gives the focus back to the card when the dialog closes', async () => {
    await open('/practice?skill=READING');
    const card = document.querySelector<HTMLElement>('article h3 button')!;
    card.focus();
    await click(card);
    await click(messages.content.close);
    expect(document.activeElement).toBe(card);
});

it('offers to go on with the open attempt of that test first', async () => {
    attempts.mockResolvedValue({
        data: [summary({ id: 'a-9', testId: 't-2' })],
        meta: { total: 1 },
    });
    await open('/practice?skill=READING');
    await click(document.querySelector<HTMLElement>('article h3 button')!);
    expect(button(t.resume)!.getAttribute('href')).toBe('/attempts/a-9');
});

it('suggests the weak part with its reason and moves on when asked', async () => {
    vi.mocked(analytics.getProgress).mockResolvedValue({
        exam: 'IELTS',
        exams: ['IELTS'],
        skills: [
            {
                skill: 'READING',
                weak: {
                    status: 'FOUND',
                    partCode: 'READING_PASSAGE_2',
                    right: 12,
                    total: 30,
                    moreAttempts: 0,
                    moreQuestions: 0,
                },
                points: [],
                readiness: null,
                start: null,
                sureRatio: null,
            },
        ],
    });
    await open();
    expect(text()).toContain('Bạn đúng 12/30 câu ở Phần 2');
    await click(t.list.another);
    expect(text()).toContain('Bạn chưa luyện Nghe');
});

it('gives no reason it cannot prove', async () => {
    vi.mocked(analytics.getProgress).mockRejectedValue(
        new ApiError(503, 'SERVICE_UNAVAILABLE'),
    );
    attempts.mockRejectedValue(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await open();
    expect(text()).not.toContain(t.list.today);
    expect(cards().length).toBeGreaterThan(0);
});

it('offers to go on with the newest open attempt', async () => {
    attempts.mockImplementation(async ({ status }) =>
        status?.includes('IN_PROGRESS')
            ? {
                  data: [summary({ id: 'a-9', testTitle: 'Phiên chợ' })],
                  meta: { total: 3 },
              }
            : { data: [], meta: { total: 0 } },
    );
    await open();
    expect(text()).toContain('Phiên chợ');
    expect(button(t.resume)!.getAttribute('href')).toBe('/attempts/a-9');
});

it('asks before it gives an attempt up, then forgets its answers', async () => {
    const key = 'bandup.answer.u-1.a-1.q-1';
    localStorage.setItem(
        key,
        '{"choices":[],"text":"x","markedForReview":false}',
    );
    attempts.mockResolvedValue({ data: [summary()], meta: { total: 1 } });
    await open();
    await click(t.abandon.open);
    expect(api.abandonAttempt).not.toHaveBeenCalled();
    vi.mocked(api.abandonAttempt).mockRejectedValueOnce(
        new ApiError(503, 'SERVICE_UNAVAILABLE'),
    );
    await click(t.abandon.confirm);
    expect(text()).toContain(messages.errors.SERVICE_UNAVAILABLE);
    expect(localStorage.getItem(key)).not.toBeNull();
    attempts.mockResolvedValue({ data: [], meta: { total: 0 } });
    await click(t.abandon.confirm);
    expect(api.abandonAttempt).toHaveBeenLastCalledWith('a-1');
    expect(localStorage.getItem(key)).toBeNull();
    expect(button(t.resume)).toBeUndefined();
});

it('offers the other exam when this one has nothing for the skill', async () => {
    parts.mockResolvedValue([]);
    await open('/practice?skill=LISTENING', 'VSTEP');
    expect(text()).toContain('Chưa có đề Nghe VSTEP nào');
    await click('Xem đề IELTS');
    expect(parts).toHaveBeenLastCalledWith('IELTS');
});

it('can try again after an error', async () => {
    parts.mockRejectedValueOnce(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await open('/practice?skill=READING');
    expect(text()).toContain(messages.errors.SERVICE_UNAVAILABLE);
    await click(messages.content.retry);
    expect(cards()).toHaveLength(4);
});

const every = (tests: api.TestParts[]) =>
    tests.flatMap(({ testId, parts }) =>
        parts.map(({ partCode }) => ({
            testId,
            partCode,
            rawScore: 8,
            maxScore: 13,
        })),
    );

it('still has shelves when every part is done', async () => {
    const tests = [paper('t-1', 'Test 1')];
    parts.mockResolvedValue(tests);
    taken.mockResolvedValue(every(tests).slice(1) as api.TakenPart[]);
    await open();
    expect(text()).not.toContain('Bạn đã làm hết bài');
    expect(cards()).toHaveLength(1);
    taken.mockResolvedValue(every(tests) as api.TakenPart[]);
    await screen.render(<Practice key="2" />, {
        id: 'u-1',
        profile: { targetExam: 'IELTS' },
    });
    expect(text()).toContain('Bạn đã làm hết bài IELTS');
    expect(cards()).toHaveLength(3);
});

it('first suggests a part again whose words are known now', async () => {
    const tests = [paper('t-1', 'Test 1')];
    parts.mockResolvedValue(tests);
    taken.mockResolvedValue(every(tests).slice(1) as api.TakenPart[]);
    vi.mocked(api.listReturns).mockResolvedValue([
        {
            testId: 't-1',
            partCode: 'READING_PASSAGE_2',
            deckId: 'd-1',
            knownCount: 11,
            itemCount: 13,
            rawScore: 8,
            maxScore: 13,
            submittedAt: '2026-12-01T01:00:00Z',
        },
    ]);
    await open();
    expect(text()).toContain('Bạn đã thuộc 11/13 từ của bài này');
});
