// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { StatsPage } from '@/features/room/components/stats-page';
import { click, setup, text } from '../../render';
import { reset, stats } from './fakes';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/lib/rooms/use-room-features', () => ({
    useRoomFeatures: () => ({ rooms: true, calls: false, pending: false }),
}));
vi.mock(
    '@/features/room/api/stats',
    async () => (await import('./fakes')).stats,
);

const { render } = setup();
const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;
const some = (change = {}) => ({
    days: Array.from({ length: 30 }, (_, i) => ({
        day: i < 4 ? `2026-11-${27 + i}` : day(i - 3),
        seconds: i === 0 ? 600 : i === 29 ? 5400 : 0,
    })),
    months: Array.from({ length: 12 }, (_, i) => ({
        month: `2026-${String(i + 1).padStart(2, '0')}`,
        seconds: i === 0 ? 36_000 : 0,
    })),
    totalSeconds: 42_000,
    longestSeconds: 3_000,
    tasksDone: 7,
    ...change,
});
const rows = () =>
    [...document.querySelectorAll('tbody tr')].map((row) => row.textContent);

beforeEach(() => {
    vi.clearAllMocks();
    reset();
});

it('shows the totals and the last week', async () => {
    stats.getStats.mockResolvedValue(some());
    await render(<StatsPage />);
    expect(text()).toContain('Tổng thời gian tập trung11 giờ 40 phút');
    expect(text()).toContain('Phiên dài nhất50 phút');
    expect(text()).toContain('Việc đã xong7');
    expect(text()).toContain('Tổng cộng 1 giờ 30 phút');
    expect(rows()).toHaveLength(7);
    expect(rows()[0]).toContain('26');
    expect(rows()[0]).toContain('1 giờ 30 phút');
});

it('goes over a month and a year, each with its table', async () => {
    stats.getStats.mockResolvedValue(some());
    await render(<StatsPage />);
    await click('30 ngày');
    expect(text()).toContain('Tổng cộng 1 giờ 40 phút');
    expect(rows()).toHaveLength(30);
    await click('12 tháng');
    expect(text()).toContain('Tổng cộng 10 giờ');
    expect(rows()).toHaveLength(12);
    expect(rows().at(-1)).toContain('1 năm 2026');
});

it('says how to begin when there is nothing yet', async () => {
    const all = some();
    stats.getStats.mockResolvedValue({
        ...all,
        days: all.days.map((one) => ({ ...one, seconds: 0 })),
    });
    await render(<StatsPage />);
    expect(text()).toContain('Chưa có phút nào trong khoảng này.');
});
