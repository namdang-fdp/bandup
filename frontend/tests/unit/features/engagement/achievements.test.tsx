// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import type { Achievements as Data } from '@/features/engagement/api/achievements';
import { Achievements } from '@/features/engagement/components/achievements';
import { button, click, setup, text } from '../../render';

const api = vi.hoisted(() => ({ getAchievements: vi.fn() }));
vi.mock('@/features/engagement/api/achievements', () => api);

const { render } = setup();
const fresh: Data = {
    xpToday: 0,
    xpThisWeek: 0,
    xpTotal: 0,
    rules: {
        dayMax: 200,
        minuteMax: 10,
        word: 1,
        sentence: 2,
        question: 3,
        essay: 40,
    },
    records: { dayXp: null, weekXp: null, dayMinutes: null, streak: null },
    nextSpeaking: null,
    badges: [
        {
            code: 'STREAK_3',
            kind: 'STREAK',
            target: 3,
            progress: 0,
            earnedOn: null,
            speaking: false,
        },
        {
            code: 'STREAK_7',
            kind: 'STREAK',
            target: 7,
            progress: 0,
            earnedOn: null,
            speaking: true,
        },
        {
            code: 'TESTS_1',
            kind: 'TESTS',
            target: 1,
            progress: 0,
            earnedOn: null,
            speaking: false,
        },
    ],
};
const learner: Data = {
    ...fresh,
    xpToday: 70,
    xpThisWeek: 320,
    xpTotal: 1240,
    records: {
        dayXp: { value: 150, date: '2026-03-12' },
        weekXp: { value: 640, date: '2026-03-09' },
        dayMinutes: { value: 45, date: '2026-03-12' },
        streak: 5,
    },
    badges: [
        { ...fresh.badges[0], progress: 3, earnedOn: '2026-03-11' },
        { ...fresh.badges[1], progress: 5 },
        // Kept although the numbers behind it are gone.
        { ...fresh.badges[2], progress: 0, earnedOn: '2026-03-10' },
    ],
};
beforeEach(() => void api.getAchievements.mockReset());

it('shows XP, the own best and how far the next badge is', async () => {
    api.getAchievements.mockResolvedValue(learner);
    await render(<Achievements />);
    expect(text()).toContain('70 XP');
    expect(text()).toContain('Tổng cộng1.240 XP');
    expect(text()).toContain('Tuần từ 9 thg 3, 2026');
    expect(text()).toContain('Chuỗi dài nhất5 ngày');
    expect(text()).toContain('2 trên 3');
    expect(text()).toContain('5 trên 7 ngày');
    expect(text()).toContain('3: đạt ngày 11 thg 3, 2026');
    expect(text()).toContain('7: chưa đạt');
    expect(text()).toContain('Bạn đã đạt mọi huy hiệu ở đây.');
    expect(button('Vào luyện tập')).toBeUndefined();
    expect(text()).toContain('Huy hiệu sắp đạt: Chuỗi ngày học');
    expect(button('Học tiếp')!.getAttribute('href')).toBe('/practice');
});

it('explains XP with the numbers of the server', async () => {
    api.getAchievements.mockResolvedValue({ ...learner, xpToday: 200 });
    await render(<Achievements />);
    expect(text()).toContain('đã đủ XP tối đa');
    await click('XP tính thế nào?');
    expect(text()).toContain('Nộp một bài Viết 40 XP');
    expect(text()).toContain('Mỗi phút học cho tối đa 10 XP.');
});

it('invites a new learner and shows no empty records', async () => {
    api.getAchievements.mockResolvedValue(fresh);
    await render(<Achievements />);
    expect(button('Vào luyện tập')!.getAttribute('href')).toBe('/practice');
    expect(text()).not.toContain('Kỷ lục');
    expect(text()).not.toContain('Tổng cộng');
    expect(text()).toContain('0 trên 3 ngày');
});

it('marks the badges that give a speaking session', async () => {
    api.getAchievements.mockResolvedValue(learner);
    await render(<Achievements />);
    expect(text().split('+1 lượt nói')).toHaveLength(2);
});
