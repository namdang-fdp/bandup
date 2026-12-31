// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import Page from '@/app/(identity)/(workspace)/(menu)/home/page';
import type { SkillProgress } from '@/features/analytics/api/analytics';
import { ApiError } from '@/lib/api/errors';
import { router } from '../../navigation';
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
    achievements: vi.fn(),
}));
vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('next-intl/server', () => ({ getTranslations: vi.fn() }));
// Runs on the server only; `setup` gives every text.
vi.mock('@/i18n/texts', () => ({
    Texts: ({ children }: { children: ReactNode }) => children,
}));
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

vi.mock('@/features/engagement/api/achievements', () => ({
    getAchievements: api.achievements,
}));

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

const today = '2027-03-04';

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
    api.achievements.mockReset().mockResolvedValue({
        xpToday: 64,
        xpThisWeek: 464,
        xpTotal: 2924,
        records: {},
        rules: {},
        badges: [
            { code: 'a', kind: 'XP', progress: 1, target: 1, earnedOn: today },
            { code: 'b', kind: 'STREAK', progress: 3, target: 7 },
            { code: 'c', kind: 'WORDS', progress: 40, target: 50 },
        ],
    });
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

it('tells a new learner what to do first in every tile', async () => {
    await open({ targetExam: null, targetLevel: null });
    expect(document.querySelector('h1')!.textContent).toBe('Chào An');
    expect(button('Đặt mục tiêu')!.getAttribute('href')).toBe('/account/goal');
    expect(tasks()).toEqual([
        ['Chọn đề: Làm một đề VSTEP', '/practice?exam=VSTEP'],
    ]);
    expect(button('Làm bài đầu vào')!.getAttribute('href')).toBe('/placement');
    expect(button('Tham gia')!.getAttribute('href')).toBe('/league');
    expect(text()).toContain('Bạn chưa làm bài nào');
    expect(text()).toContain('Làm ít nhất hai đề cùng kỹ năng');
    expect(text()).not.toContain('Từ bạn còn thiếu');
});

it('takes someone new to the first questions, and nobody else', async () => {
    await open({ onboarding: ['GOAL', 'HABIT'] });
    expect(router.replace).toHaveBeenCalledWith('/welcome');
    expect(text()).not.toContain('Chào An');
    router.replace.mockClear();
    await open({ ...goal, onboarding: ['GOAL', 'HABIT', 'START'] });
    expect(router.replace).not.toHaveBeenCalled();
    expect(text()).toContain('Chào An');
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
    expect(text()).toMatch(/Mục tiêu VSTEP B2.*còn 10 ngày/);
    expect(tasks()).toEqual([
        ['Làm tiếp: Chuyến tàu sớm', '/attempts/a-1'],
        ['Ôn từ: 15 từ cần ôn', '/review'],
        [
            'Luyện phần yếu nhất: Đọc · Bài đọc 4',
            '/practice?exam=VSTEP&skill=READING',
        ],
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
    const figures = [...document.querySelector('dl')!.children];
    expect(figures.map((figure) => figure.textContent)).toEqual([
        'Nghe5.5+1.0',
        'ĐọcChưa có điểm',
        'ViếtChưa có điểm',
        'NóiChưa có điểm',
    ]);
});

it('lists the weak parts, the fewest right answers first', async () => {
    api.progress.mockResolvedValue(
        progress([
            skill(),
            skill({ skill: 'READING', weak: weak(5, 'READING_PASSAGE_4') }),
        ]),
    );
    await open();
    expect(text()).toMatch(/Bài đọc 4đúng 5\/24 câu.*Phần 2đúng 9\/24 câu/);
});

it('shows the last attempts and the badge that is closest', async () => {
    api.attempts.mockImplementation(async ({ size }) =>
        page(size === 3 ? [summary({ status: 'GRADED' })] : []),
    );
    await open();
    expect(
        document.querySelector('a[href="/attempts/a-1/result"]')!.textContent,
    ).toContain('Chuyến tàu sớm');
    expect(text()).toContain('464 XP');
    expect(text()).toContain('1 trên 3');
    expect(text()).toContain('Huy hiệu sắp đạt: Từ đã ôn');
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
    const row = {
        id: 'u-1',
        displayName: 'Bình',
        rank: 1,
        xp: 640,
        me: false,
        division: 'GOLD',
    };
    api.league.mockResolvedValue({
        state: 'OPEN',
        board: [
            row,
            {
                ...row,
                id: 'u-2',
                rank: 2,
                xp: 520,
                me: true,
                division: 'SILVER',
            },
        ],
    });
    await open();
    expect(text()).toContain('Thứ 2 trên 2');
    expect(text()).toMatch(/Hạng Bạc.*Bình640 XP.*Bạn520 XP/);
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
