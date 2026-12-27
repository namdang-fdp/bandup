// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/practice/api/attempts';
import { Practice } from '@/features/practice/components/practice';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, setup, text } from '../../render';
import { summary } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');

const t = messages.practice;
const screen = setup();
const test = (changes: Partial<api.TestSummary> = {}): api.TestSummary => ({
    id: 't-1',
    aiGenerated: false,
    coverUrl: null,
    examCode: 'VSTEP',
    kind: 'SKILL',
    title: 'Chuyến tàu sớm',
    skills: ['READING'],
    durationSeconds: 3600,
    topic: null,
    difficulty: null,
    publishedAt: '2026-12-20T01:00:00Z',
    ...changes,
});
const tests = vi.mocked(api.listTests);
const attempts = vi.mocked(api.listAttempts);
const open = (address = '/practice', targetExam: string | null = 'VSTEP') => {
    history.replaceState(null, '', address);
    return screen.render(<Practice />, { id: 'u-1', profile: { targetExam } });
};
const links = () =>
    [...document.querySelectorAll('main a, a')].map((a) =>
        a.getAttribute('href'),
    );

beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    tests.mockResolvedValue({ data: [test()], meta: { total: 1 } });
    attempts.mockResolvedValue({ data: [], meta: { total: 0 } });
});
afterEach(() => localStorage.clear());

it('starts with the exam of the goal', async () => {
    await open();
    expect(tests).toHaveBeenLastCalledWith(
        expect.objectContaining({ examCode: 'VSTEP', skill: undefined }),
    );
    expect(text()).toContain('Chuyến tàu sớm');
    expect(text()).toContain('60 phút');
});

it('shows the uploaded cover of a test', async () => {
    tests.mockResolvedValue({
        data: [test({ coverUrl: 'https://files.test/cover' })],
        meta: { total: 1 },
    });
    await open();
    expect(document.querySelector('a img')?.getAttribute('src')).toBe(
        'https://files.test/cover',
    );
});

it.each([
    ['/practice?exam=IELTS', 'VSTEP', 'IELTS'],
    ['/practice?exam=ALL', 'VSTEP', undefined],
    ['/practice', null, undefined],
    ['/practice?exam=TOEFL&skill=NOPE&page=x', 'IELTS', 'IELTS'],
])('reads %s with the goal %s as %s', async (address, goal, examCode) => {
    await open(address, goal);
    expect(tests).toHaveBeenLastCalledWith({
        examCode,
        skill: undefined,
        topic: undefined,
        difficulty: undefined,
        title: undefined,
        page: 0,
        size: 24,
    });
});

it('filters by skill and takes the skill along to the test', async () => {
    await open();
    await click(messages.content.skill.LISTENING);
    expect(tests).toHaveBeenLastCalledWith(
        expect.objectContaining({ skill: 'LISTENING' }),
    );
    expect(links()).toContain('/practice/t-1?skill=LISTENING');
});

it('reads topic and difficulty from the address and shows them', async () => {
    tests.mockResolvedValue({
        data: [test({ topic: 'NATURE', difficulty: 'HARD' })],
        meta: { total: 1 },
    });
    await open('/practice?topic=NATURE&difficulty=HARD');
    expect(tests).toHaveBeenLastCalledWith(
        expect.objectContaining({ topic: 'NATURE', difficulty: 'HARD' }),
    );
    const { topic, difficulty } = messages.content;
    expect(document.querySelector('li a')?.textContent).toContain(
        `${topic.NATURE} · ${difficulty.HARD}`,
    );
});

it('ignores a topic and a difficulty that do not exist', async () => {
    await open('/practice?topic=FOOTBALL&difficulty=B2');
    expect(tests).toHaveBeenLastCalledWith(
        expect.objectContaining({ topic: undefined, difficulty: undefined }),
    );
});

it('says no match when only a topic is chosen', async () => {
    tests.mockResolvedValue({ data: [], meta: { total: 0 } });
    await open('/practice?topic=NATURE');
    expect(text()).toContain(messages.content.list.noMatch);
});

it('offers to go on with the newest open attempt', async () => {
    attempts.mockResolvedValue({
        data: [summary({ id: 'a-9', testTitle: 'Phiên chợ' })],
        meta: { total: 3 },
    });
    await open();
    expect(attempts).toHaveBeenCalledWith({
        status: ['IN_PROGRESS'],
        size: 1,
    });
    expect(text()).toContain('Phiên chợ');
    expect(button(t.resume)!.getAttribute('href')).toBe('/attempts/a-9');
    expect(links()).toContain('/attempts?status=IN_PROGRESS');
});

it('lists the tests even when the open attempts cannot be read', async () => {
    attempts.mockRejectedValue(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await open();
    expect(button(t.resume)).toBeUndefined();
    expect(text()).toContain('Chuyến tàu sớm');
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

it('tells no tests at all from no match', async () => {
    tests.mockResolvedValue({ data: [], meta: { total: 0 } });
    await open('/practice?title=zzz');
    expect(text()).toContain(messages.content.list.noMatch);
    // Without the goal too, or a goal nobody wrote tests for would hide the rest.
    await click(messages.content.list.clear);
    expect(location.search).toBe('?exam=ALL');
    expect(text()).toContain(t.list.emptyTitle);
});

it('says when only the exam of the goal has no tests', async () => {
    tests.mockResolvedValue({ data: [], meta: { total: 0 } });
    await open();
    expect(text()).toContain('Chưa có đề VSTEP nào');
    await click(t.list.allExams);
    expect(location.search).toBe('?exam=ALL');
});

it('can try again after an error', async () => {
    tests.mockRejectedValueOnce(new ApiError(503, 'SERVICE_UNAVAILABLE'));
    await open();
    expect(text()).toContain(messages.errors.SERVICE_UNAVAILABLE);
    await click(messages.content.retry);
    expect(text()).toContain('Chuyến tàu sớm');
});

it('says which tests AI wrote', async () => {
    tests.mockResolvedValue({
        data: [test(), test({ id: 't-2', aiGenerated: true })],
        meta: { total: 2 },
    });
    await open();
    expect(text().split(messages.content.source.AI_GENERATED)).toHaveLength(2);
});
