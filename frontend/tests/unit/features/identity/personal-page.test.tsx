// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import Page from '@/app/(identity)/(workspace)/(menu)/account/page';
import { ApiError } from '@/lib/api/errors';
import { button, click, setup, text } from '../../render';
import { summary } from '../practice/fixtures';

const api = vi.hoisted(() => ({
    attempts: vi.fn(),
    decks: vi.fn(),
    habit: vi.fn(),
}));
vi.mock('next-intl/server', () => ({ getTranslations: vi.fn() }));
vi.mock('@/features/practice/api/attempts', () => ({
    listAttempts: api.attempts,
}));
vi.mock('@/features/engagement/api/habit', () => ({ getHabit: api.habit }));
vi.mock('@/features/vocabulary/api/decks', () => ({ listDecks: api.decks }));

const { render } = setup();
const profile = {
    displayName: 'An',
    targetExam: 'VSTEP',
    targetLevel: 'C1',
    examDate: null,
    joinedAt: '2026-12-24T03:00:00Z',
    avatarUrl: null,
};
const page = (data: unknown[], total = data.length) => ({
    data,
    meta: { total },
});
beforeEach(() => {
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            observe() {}
            disconnect() {}
        },
    );
    api.attempts.mockReset().mockResolvedValue(page([]));
    api.decks.mockReset().mockResolvedValue(page([]));
    api.habit.mockReset().mockResolvedValue({
        goalMinutes: 20,
        today: '2026-03-02',
        minutesToday: 12,
        goalMet: false,
        streak: 3,
        longestStreak: 5,
        week: [{ date: '2026-03-02', status: 'LEARNED' }],
    });
});
const tiles = () =>
    [...document.querySelectorAll('a')]
        .map((link) => link.textContent)
        .filter((name) => /bài đã nộp|từ đã thuộc|bộ thẻ|đầu tiên/.test(name));

it('counts what was handed in, the known words of every deck and the decks', async () => {
    api.attempts.mockImplementation(async ({ status }) =>
        status ? page([summary()], 12) : page([summary()], 15),
    );
    api.decks.mockResolvedValue(page([{ knownCount: 3 }, { knownCount: 4 }]));
    await render(<Page />, { profile });
    expect(tiles()).toEqual(['12 bài đã nộp', '7 từ đã thuộc', '2 bộ thẻ']);
    expect(api.attempts).toHaveBeenCalledWith({
        status: ['SUBMITTED', 'GRADING', 'GRADED'],
        size: 1,
    });
    expect(text()).toContain('Tham gia tháng 12');
    expect(text()).toContain('Bài làm gần đây');
    expect(text()).toContain('12 phút');
    expect(document.querySelector('a[href="/account/habit"]')).not.toBeNull();
});

it('invites a new learner instead of counting to zero', async () => {
    await render(<Page />, { profile });
    expect(tiles()).toEqual(['Làm bài đầu tiên', 'Tạo bộ thẻ đầu tiên']);
    expect(text()).not.toContain('Bài làm gần đây');
});

it('keeps the rest when one part fails, and tries that part again', async () => {
    api.decks.mockRejectedValueOnce(new ApiError(503, 'INTERNAL_ERROR'));
    await render(<Page />, { profile });
    expect(tiles()).toEqual(['Làm bài đầu tiên']);
    expect(document.querySelectorAll('[role=alert]')).toHaveLength(1);
    await click(button('Thử lại')!);
    expect(tiles()).toEqual(['Làm bài đầu tiên', 'Tạo bộ thẻ đầu tiên']);
});
