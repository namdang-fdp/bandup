// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { HabitPage } from '@/features/engagement/components/habit-page';
import { RemindersOff } from '@/features/engagement/components/reminders-off';
import { ApiError } from '@/lib/api/errors';
import { button, click, setup, text } from '../../render';

const api = vi.hoisted(() => ({
    getHabit: vi.fn(),
    saveHabit: vi.fn(),
    turnRemindersOff: vi.fn(),
}));
vi.mock('@/features/engagement/api/habit', () => api);
vi.mock('@/components/ui/goey-toaster', () => ({
    gooeyToast: { success() {}, error() {} },
}));

const { render } = setup();
const week = (statuses: string) =>
    [...statuses].map((letter, i) => ({
        date: `2026-03-0${i + 2}`,
        status: { L: 'LEARNED', R: 'RESTED', M: 'MISSED', A: 'AHEAD' }[letter],
    }));
const fresh = {
    goalMinutes: null,
    reminderEnabled: false,
    reminderTime: null,
    timezone: 'Asia/Ho_Chi_Minh',
    today: '2026-03-05',
    minutesToday: 0,
    goalMet: false,
    streak: 0,
    longestStreak: 0,
    week: week('MMMAAAA'),
};
const learner = {
    ...fresh,
    goalMinutes: 20,
    reminderEnabled: true,
    reminderTime: '19:30',
    minutesToday: 12,
    streak: 7,
    longestStreak: 15,
    week: week('LRLLAAA'),
};
beforeEach(() => {
    api.getHabit.mockReset().mockResolvedValue(learner);
    api.saveHabit
        .mockReset()
        .mockImplementation(async (body) => ({ ...learner, ...body }));
    api.turnRemindersOff.mockReset().mockResolvedValue({});
});

it('shows today, the streak and each day in words', async () => {
    await render(<HabitPage />);
    expect(text()).toContain('12 phút trên 20 phút');
    expect(text()).toContain('Chuỗi 7 ngày Dài nhất: 15 ngày');
    expect(text()).toContain('Thứ Ba: nghỉ, vẫn giữ chuỗi');
    expect(text()).toContain('Thứ Năm, hôm nay: đã học');
    expect(text()).toContain('đã dùng ngày nghỉ');
    expect(text()).toContain('Theo giờ Việt Nam');
});

it('says what one more day is worth', async () => {
    api.getHabit.mockResolvedValue({ ...learner, week: week('LLLAAAA') });
    await render(<HabitPage />);
    expect(text()).toContain('chuỗi lên 8 ngày');
});

it('offers a first goal without counting zeros', async () => {
    api.getHabit.mockResolvedValue(fresh);
    await render(<HabitPage />);
    expect(text()).toContain('để bắt đầu chuỗi ngày');
    expect(text()).not.toContain('Chuỗi 0');
    expect(text()).not.toContain('Nhắc lúc');
    await click('Lưu');
    expect(api.saveHabit.mock.calls[0][0]).toEqual({
        goalMinutes: 20,
        reminderEnabled: false,
        reminderTime: '20:00',
    });
});

it('saves a change and keeps what was not touched', async () => {
    await render(<HabitPage />);
    expect(button('Lưu')!.hasAttribute('disabled')).toBe(true);
    await click(button('40 phút')!);
    await click(document.querySelector<HTMLElement>('[role=switch]')!);
    await click('Lưu');
    expect(api.saveHabit.mock.calls[0][0]).toEqual({
        goalMinutes: 40,
        reminderEnabled: false,
        reminderTime: '19:30',
    });
    expect(button('Lưu')!.hasAttribute('disabled')).toBe(true);
});

it('turns reminders off with the token and takes it out of the address', async () => {
    history.replaceState(null, '', '/reminders/off#secret');
    await render(<RemindersOff />);
    expect(api.turnRemindersOff.mock.calls[0][0]).toBe('secret');
    expect(location.hash).toBe('');
    expect(text()).toContain('Đã tắt email nhắc học');
});

it('can try again, and says when the link lacks its end', async () => {
    api.turnRemindersOff.mockRejectedValueOnce(new ApiError(500, 'UNKNOWN'));
    history.replaceState(null, '', '/reminders/off#secret');
    await render(<RemindersOff />);
    expect(text()).toContain('Chưa tắt được');
    await click('Thử lại');
    expect(api.turnRemindersOff.mock.calls[1][0]).toBe('secret');
    expect(text()).toContain('Đã tắt email nhắc học');
});

it('asks nothing without a token', async () => {
    await render(<RemindersOff />);
    expect(text()).toContain('Link này bị thiếu');
    expect(api.turnRemindersOff).not.toHaveBeenCalled();
});
