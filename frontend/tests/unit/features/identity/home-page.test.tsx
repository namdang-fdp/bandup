// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Page from '@/app/(identity)/(workspace)/(menu)/home/page';
import type { SkillProgress } from '@/features/analytics/api/analytics';
import { ApiError } from '@/lib/api/errors';
import { button, click, setup, text } from '../../render';
import { progress, skill } from '../analytics/fixtures';
import { summary } from '../practice/fixtures';

const api = vi.hoisted(() => ({
    attempts: vi.fn(),
    today: vi.fn(),
    progress: vi.fn(),
    habit: vi.fn(),
    missing: vi.fn(),
    league: vi.fn(),
}));
vi.mock('next-intl/server', () => ({ getTranslations: vi.fn() }));
vi.mock('@/features/practice/api/attempts', () => ({
    listAttempts: api.attempts,
}));
vi.mock('@/features/vocabulary/api/reviews', () => ({ getToday: api.today }));
vi.mock('@/features/vocabulary/api/ideas', () => ({
    listMissing: api.missing,
    saveMissing: vi.fn(),
}));
vi.mock('@/features/analytics/api/analytics', () => ({
    getProgress: api.progress,
}));
vi.mock('@/features/engagement/api/habit', () => ({ getHabit: api.habit }));
vi.mock('@/features/engagement/api/league', () => ({ getLeague: api.league }));

const { render } = setup();
const goal = { targetExam: 'VSTEP', targetLevel: 'B2', examDate: '2027-03-14' };
const open = (profile: object = goal) => render(<Page />, { profile });
const page = (data: unknown[]) => ({ data, meta: { total: data.length } });
const due = (dueCount: number) => ({ dueCount, newCount: 0, waitingCount: 0 });
const weak = (right: number, partCode: string) => ({
    ...skill().weak!,
    right,
    partCode,
});
/** The tasks of today: what they say and where they lead. */
const tasks = () =>
    [...document.querySelectorAll('ul')][0]
        .querySelectorAll<HTMLAnchorElement>('a')
        .values()
        .map((link) => [
            link.getAttribute('aria-label'),
            link.getAttribute('href'),
        ])
        .toArray();

beforeEach(() => {
    vi.useFakeTimers({
        now: new Date(2027, 2, 4, 15),
        shouldAdvanceTime: true,
    });
    api.attempts.mockReset().mockResolvedValue(page([]));
    api.today.mockReset().mockResolvedValue([due(0), due(0)]);
    api.progress.mockReset().mockResolvedValue(progress([]));
    api.missing.mockReset().mockResolvedValue(page([]));
    api.league.mockReset().mockResolvedValue({ state: 'OUT', board: [] });
    api.habit.mockReset().mockResolvedValue({
        goalMinutes: 20,
        today: '2027-03-04',
        minutesToday: 12,
        goalMet: false,
        streak: 3,
        longestStreak: 5,
        week: [{ date: '2027-03-04', status: 'LEARNED' }],
    });
});
afterEach(() => void vi.useRealTimers());

it('gives a new learner one thing to do and nothing empty to look at', async () => {
    await open({ targetExam: null, targetLevel: null });
    expect(document.querySelector('h1')!.textContent).toBe('Chào An');
    expect(button('Đặt mục tiêu')!.getAttribute('href')).toBe('/account/goal');
    expect(tasks()).toEqual([
        ['Chọn đề: Làm một đề VSTEP', '/practice?exam=VSTEP'],
    ]);
    expect(text()).not.toContain('Điểm gần nhất');
    expect(text()).not.toContain('Từ bạn còn thiếu');
    expect(text()).not.toContain('Giải đấu tuần');
});

it('starts with the open attempt, then the words, then the weakest part', async () => {
    api.attempts.mockResolvedValue(page([summary()]));
    api.today.mockResolvedValue([due(9), due(6)]);
    const reading: Partial<SkillProgress> = {
        skill: 'READING',
        weak: weak(5, 'READING_PASSAGE_4'),
    };
    api.progress.mockResolvedValue(progress([skill(), skill(reading)]));
    await open();
    expect(text()).toContain('VSTEP B2 · còn 10 ngày');
    expect(tasks()).toEqual([
        ['Làm tiếp: Chuyến tàu sớm', '/attempts/a-1'],
        ['Ôn từ: 15 từ cần ôn', '/review'],
        ['Luyện: Đọc · Bài đọc 4', '/practice?exam=VSTEP&skill=READING'],
    ]);
    expect(api.attempts).toHaveBeenCalledWith({
        status: ['IN_PROGRESS'],
        size: 1,
    });
    expect(text()).toContain('12 phút');
});

it('shows the last score of each skill and which has none', async () => {
    api.progress.mockResolvedValue(progress([skill()]));
    await open();
    const tiles = [
        ...document.querySelectorAll('section[aria-labelledby] li'),
    ].map((tile) => tile.textContent);
    expect(tiles).toEqual([
        'Nghe5.5Yếu nhất: Phần 2',
        'ĐọcChưa có điểm',
        'ViếtChưa có điểm',
    ]);
});

it('shows words that were missing once there are some', async () => {
    api.missing.mockResolvedValue(
        page([
            {
                id: 'm-1',
                exerciseId: 'i-1',
                termVi: 'túi vải',
                suggestedEn: 'a cloth bag',
                deckId: null,
            },
        ]),
    );
    await open();
    expect(text()).toContain('a cloth bag');
});

it('shows the own place while the league is open', async () => {
    const row = { rank: 1, xp: 640, me: false, division: 'GOLD' };
    api.league.mockResolvedValue({
        state: 'OPEN',
        board: [row, { rank: 2, xp: 520, me: true, division: 'SILVER' }],
    });
    await open();
    expect(text()).toContain('Thứ 2 trên 2');
    expect(text()).toContain('Hạng Bạc · 520 XP');
    expect(button('Xem bảng')!.getAttribute('href')).toBe('/league');
});

it('says nothing about the days of an exam that is over', async () => {
    await open({ ...goal, examDate: '2027-03-01' });
    expect(text()).toContain('VSTEP B2');
    expect(text()).not.toMatch(/còn -?\d+ ngày/);
});

it('keeps the rest when one part fails, and tries that part again', async () => {
    api.today.mockRejectedValueOnce(new ApiError(503, 'INTERNAL_ERROR'));
    api.today.mockResolvedValue([due(4)]);
    await open();
    expect(document.querySelectorAll('[role=alert]')).toHaveLength(1);
    expect(tasks()).toHaveLength(1);
    await click(button('Thử lại')!);
    expect(tasks()).toHaveLength(2);
});
