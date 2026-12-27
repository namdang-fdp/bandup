// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Welcome } from '@/app/(identity)/(workspace)/welcome/welcome';
import * as analytics from '@/features/analytics/api/analytics';
import * as habits from '@/features/engagement/api/habit';
import * as identity from '@/features/identity/api/identity';
import * as practice from '@/features/practice/api/attempts';
import { apiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, setup, text, write } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/lib/api/client', () => ({
    apiClient: { put: vi.fn() },
    authClient: {},
}));
vi.mock('@/features/analytics/api/analytics');
vi.mock('@/features/engagement/api/habit');
vi.mock('@/features/identity/api/identity');
vi.mock('@/features/practice/api/attempts');
vi.mock('@/components/ui/goey-toaster', () => ({
    gooeyToast: { success: vi.fn(), error: vi.fn() },
}));

const t = messages.welcome;
const { render } = setup();
const save = vi.mocked(identity.updateProfile);
const saveHabit = vi.mocked(habits.saveHabit);
const placement = vi.mocked(practice.getPlacement);
const start = vi.mocked(practice.startPlacement);
const listTests = vi.mocked(practice.listTests);
const habit = {
    goalMinutes: null,
    reminderEnabled: false,
    reminderTime: null,
    timezone: 'Asia/Ho_Chi_Minh',
};
const part = (skill: string, status: string) => ({
    skill,
    status,
    durationSeconds: 450,
});
const marks = () =>
    vi
        .mocked(apiClient.put)
        .mock.calls.map(([path]) => path.replace('/profile/onboarding/', ''));
const title = () => document.querySelector('h1')!.textContent;
const link = (name: string) => button(name)?.getAttribute('href');
/** Only these lists of tests hold anything. */
const tests = (...lists: string[]) =>
    listTests.mockImplementation(async ({ kind, skill }) => {
        const data = lists.includes(kind ?? skill ?? '') ? [{ id: 't' }] : [];
        return { data, meta: { total: data.length } } as never;
    });
const open = (onboarding: string[], profile: object = {}) =>
    render(<Welcome />, {
        profile: {
            timezone: 'Asia/Ho_Chi_Minh',
            explanationLocale: 'vi',
            targetExam: null,
            targetLevel: null,
            examDate: null,
            onboarding,
            ...profile,
        },
    });
const goal = { targetExam: 'VSTEP', targetLevel: 'B2' };

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({
        now: new Date('2026-12-28T03:00:00Z'),
        shouldAdvanceTime: true,
    });
    window.scrollTo = vi.fn() as never;
    vi.mocked(apiClient.put).mockResolvedValue({ data: { data: {} } });
    save.mockResolvedValue({} as never);
    vi.mocked(habits.getHabit).mockResolvedValue(habit as never);
    saveHabit.mockResolvedValue(habit as never);
    placement.mockResolvedValue({
        parts: [part('LISTENING', 'DONE'), part('READING', 'READY')],
    } as never);
    tests('READING', 'FULL');
});
afterEach(() => void vi.useRealTimers());

it('saves every answer on the way', async () => {
    await open([]);
    expect(title()).toBe(t.exam.title);
    expect(button(t.back)).toBeUndefined();
    expect(button(t.next)!.hasAttribute('disabled')).toBe(true);
    await click('VSTEP');
    await click(t.next);
    expect(title()).toBe(t.level.title);
    expect(save).not.toHaveBeenCalled();
    await click('B2');
    await click(t.next);
    expect(save.mock.calls[0][0]).toMatchObject({
        targetExam: 'VSTEP',
        targetLevel: 'B2',
        examDate: null,
    });
    expect(marks()).toEqual(['GOAL']);
    expect(title()).toBe(messages.engagement.goal.title);
    await click('40 phút');
    await click(t.next);
    expect(saveHabit.mock.calls[0][0]).toMatchObject({
        goalMinutes: 40,
        reminderEnabled: false,
    });
    expect(marks()).toEqual(['GOAL', 'HABIT']);
    expect(title()).toBe(t.start.title);
});

it('stays on a question whose answer could not be saved', async () => {
    save.mockRejectedValue(new ApiError(503, 'INTERNAL_ERROR'));
    await open([]);
    await click('IELTS');
    await click(t.next);
    await click(t.next);
    expect(document.querySelector('[role=alert]')).not.toBeNull();
    expect(title()).toBe(t.level.title);
    expect(marks()).toEqual([]);
});

it('skips the exam together with its level, and does not ask again', async () => {
    await open([]);
    await click(t.skip);
    expect(title()).toBe(messages.engagement.goal.title);
    await click(t.skip);
    expect(title()).toBe(t.start.title);
    expect(marks()).toEqual(['GOAL', 'HABIT']);
    expect(save).not.toHaveBeenCalled();
    expect(saveHabit).not.toHaveBeenCalled();
    await click(t.back);
    await click(t.back);
    expect(title()).toBe(t.exam.title);
});

it('opens what is left of the quick test at once', async () => {
    start.mockResolvedValue({ id: 'a-1' } as never);
    await open(['GOAL', 'HABIT'], goal);
    expect(text()).toContain('Đọc, khoảng 8 phút');
    await click(t.next);
    expect(start.mock.calls[0][0]).toBe('READING');
    expect(marks()).toEqual(['START']);
    expect(router.push).toHaveBeenCalledWith('/attempts/a-1');
});

it.each([
    ['IELTS', () => {}],
    ['VSTEP', () => placement.mockResolvedValue({ parts: [] } as never)],
    [
        'VSTEP',
        () => placement.mockRejectedValue(new ApiError(503, 'INTERNAL_ERROR')),
    ],
])('offers no quick test without one for %s', async (targetExam, prepare) => {
    prepare();
    await open(['GOAL', 'HABIT'], { targetExam });
    expect(text()).not.toContain(t.start.TEST.title);
    await click(t.start.LATER.title);
    await click(t.next);
    expect(marks()).toEqual(['START']);
    expect(title()).not.toBe(t.start.title);
});

it.each([
    [
        { READING: '6', WRITING: '6', LISTENING: '7' },
        '/practice?exam=VSTEP&skill=READING',
    ],
    [{ READING: '6', SPEAKING: '4' }, '/speaking'],
])('starts with the lowest of the old scores %o', async (scores, href) => {
    vi.mocked(analytics.reportScores).mockResolvedValue({} as never);
    await open(['GOAL', 'HABIT'], goal);
    await click(t.start.SCORES.title);
    expect(marks()).toEqual([]);
    await click(messages.placement.scores.chooseDate);
    await click(
        document.querySelector<HTMLElement>('[data-day="2026-12-01"] button')!,
    );
    for (const [skill, score] of Object.entries(scores))
        await write(
            document.querySelector<HTMLInputElement>(
                `input[name="scores.${skill}"]`,
            )!,
            score,
        );
    await click(messages.placement.scores.save);
    expect(marks()).toEqual(['START']);
    expect(document.querySelector(`a[href="${href}"]`)).not.toBeNull();
    expect(router.push).not.toHaveBeenCalled();
});

it.each([
    [
        'the exam is near',
        { ...goal, examDate: '2027-01-27' },
        ['FULL', 'READING'],
        '/mock-exams',
    ],
    [
        'it is further away',
        { ...goal, examDate: '2027-01-28' },
        ['FULL', 'READING'],
        '/practice?skill=READING',
    ],
    [
        'there is no whole exam',
        { ...goal, examDate: '2027-01-01' },
        ['READING'],
        '/practice?skill=READING',
    ],
    ['there are no tests', goal, [], '/decks/shared'],
    ['there is no goal', {}, ['FULL', 'READING'], '/decks/shared'],
])('suggests one thing when %s', async (_case, profile, lists, href) => {
    tests(...lists);
    await open(['GOAL', 'HABIT'], profile);
    await click(t.start.LATER.title);
    await click(t.next);
    expect(document.querySelector('main a')!.getAttribute('href')).toBe(href);
    expect(link(t.home)).toBe('/home');
});

it('has nothing to ask someone who answered', async () => {
    await open(['GOAL', 'HABIT', 'START']);
    expect(router.replace).toHaveBeenCalledWith('/home');
    expect(document.querySelector('h1')).toBeNull();
});
