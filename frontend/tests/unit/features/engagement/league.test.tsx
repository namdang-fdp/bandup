// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import type {
    League as Data,
    LeagueRow,
} from '@/features/engagement/api/league';
import { League } from '@/features/engagement/components/league';
import { ApiError } from '@/lib/api/errors';
import { button, click, setup, text } from '../../render';

const api = vi.hoisted(() => ({
    getLeague: vi.fn(),
    joinLeague: vi.fn(),
    leaveLeague: vi.fn(),
}));
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('@/features/engagement/api/league', () => api);
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const { render } = setup();
const row = (name: string, rank: number, more: object = {}): LeagueRow => ({
    id: name,
    displayName: name,
    handle: `${name}-page`,
    avatarUrl: null,
    me: false,
    rank,
    xp: 100 - rank,
    division: null,
    outcome: null,
    ...more,
});
const out: Data = {
    state: 'OUT',
    division: null,
    missing: null,
    endsAt: '2026-03-08T17:00:00Z',
    settling: false,
    board: [],
    lastWeek: null,
    friends: [row('an', 1, { me: true })],
};
const open: Data = {
    ...out,
    state: 'OPEN',
    division: 'SILVER',
    lastWeek: { rank: 2, xp: 1240, outcome: 'UP' },
    board: [
        row('minh', 1, { division: 'BRONZE', outcome: 'UP' }),
        row('an', 2, { division: 'SILVER', outcome: 'STAY', me: true }),
        row('lan', 3, { division: 'GOLD', outcome: 'DOWN' }),
    ],
};

beforeEach(() => void vi.resetAllMocks());

it('says what joining shows to others, then joins', async () => {
    api.getLeague.mockResolvedValue(out);
    api.joinLeague.mockResolvedValue({ ...out, state: 'WAITING', missing: 2 });
    await render(<League />);
    expect(text()).toContain('Tuần này đến hết Chủ nhật 8/3');
    expect(text()).toContain('thấy tên, ảnh, hạng và XP tuần này của bạn');
    await click('Tham gia');
    expect(text()).toContain('Cần thêm 2 người nữa');
    expect(document.activeElement?.getAttribute('role')).toBe('tabpanel');
    expect(button('Rời giải')).toBeDefined();
});

it('shows the group, who moves and last week', async () => {
    api.getLeague.mockResolvedValue(open);
    api.leaveLeague.mockResolvedValue({ ...out, division: 'SILVER' });
    await render(<League />);
    expect(text()).toContain('Tuần trước: thứ 2, 1.240 XP. Bạn lên hạng Bạc!');
    expect(text()).toContain('minhĐồngĐang lên hạng99 XP');
    expect(text()).toContain('BạnBạc98 XP');
    expect(text()).toContain('lanVàngĐang xuống hạng97 XP');
    await click('Rời giải');
    expect(text()).not.toContain('minh');
    expect(button('Tham gia')).toBeDefined();
});

it('opens the friends board while the league waits', async () => {
    api.getLeague.mockResolvedValue({
        ...out,
        state: 'WAITING',
        missing: 1,
        friends: [row('minh', 1), row('an', 2, { me: true })],
    });
    await render(<League />);
    expect(text()).toContain('Bạn bè thấy XP tuần này của nhau.');
    expect(text()).toContain('minh99 XP');
});

it('shows a hidden learner nobody', async () => {
    api.getLeague.mockResolvedValue({ ...out, state: 'HIDDEN', friends: [] });
    await render(<League />);
    expect(button('Mở Cài đặt')!.getAttribute('href')).toBe(
        '/account/settings',
    );
    expect(button('Tham gia')).toBeUndefined();
});

it('keeps the page and says why joining failed', async () => {
    api.getLeague.mockResolvedValue(out);
    api.joinLeague.mockRejectedValue(new ApiError(409, 'PAGE_HIDDEN'));
    await render(<League />);
    await click('Tham gia');
    expect(toast.error).toHaveBeenCalledWith(
        'Chưa làm được',
        'Hãy bật trang công khai trong Cài đặt trước.',
    );
    expect(button('Tham gia')).toBeDefined();
});

it('puts the first three on steps and marks who moves', async () => {
    const rows = [
        row('a', 1, { division: 'GOLD', outcome: 'STAY' }),
        row('b', 1, { division: 'SILVER', outcome: 'UP', xp: 99 }),
        row('c', 3, { division: 'SILVER', outcome: 'STAY' }),
        row('an', 4, { division: 'BRONZE', outcome: 'STAY', me: true }),
        row('d', 5, { division: 'BRONZE', outcome: 'STAY' }),
        row('e', 6, { division: 'SILVER', outcome: 'DOWN' }),
    ];
    api.getLeague.mockResolvedValue({ ...open, board: rows });
    await render(<League />);
    const [podium, others] = [...document.querySelectorAll('ol')].slice(1);
    expect(podium.children).toHaveLength(3);
    // Equal XP stands equally high.
    expect(podium.textContent!.match(/XP1/g)).toHaveLength(2);
    expect([...others.children].map((one) => one.textContent)).toEqual([
        '4BạnĐồng96 XP',
        '5dĐồng95 XP',
        'Phía dưới là nhóm xuống hạng',
        '6eBạcĐang xuống hạng94 XP',
    ]);
    expect(text()).toContain('Thêm 2 XP là vượt c.');
});

it('puts nobody on a step before anyone has XP', async () => {
    const rows = ['an', 'b', 'c', 'd', 'e'].map((name) =>
        row(name, 1, {
            xp: 0,
            division: 'BRONZE',
            outcome: 'STAY',
            me: name === 'an',
        }),
    );
    api.getLeague.mockResolvedValue({ ...open, board: rows });
    await render(<League />);
    expect(document.querySelectorAll('ol')).toHaveLength(2);
    expect(text()).toContain('XP đầu tiên của tuần');
});
