// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { JoinPage } from '@/features/room/components/join-page';
import { RoomsPage } from '@/features/room/components/rooms-page';
import { ApiError } from '@/lib/api/errors';
import { notFound, router } from '../../navigation';
import { button, click, settle, setup, text, write } from '../../render';
import { card, reports, reset, room, rooms } from './fakes';

const features = vi.hoisted(() => ({
    now: { rooms: true, calls: false, pending: false },
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/lib/rooms/use-room-features', () => ({
    useRoomFeatures: () => features.now,
}));
vi.mock(
    '@/features/room/api/rooms',
    async () => (await import('./fakes')).rooms,
);
vi.mock(
    '@/features/room/api/reports',
    async () => (await import('./fakes')).reports,
);

const { render } = setup();
const me = { id: 'me' };
const lists = (mine: object[], invited: object[] = []) =>
    rooms.listRooms.mockImplementation(async (view: string) =>
        view === 'MINE' ? mine : invited,
    );
const field = (label: string) =>
    document.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!;
const labelled = (label: string) => {
    const found = [...document.querySelectorAll('label')].find(
        ({ textContent }) => textContent === label,
    )!;
    return document.getElementById(found.htmlFor) as HTMLInputElement;
};
const reason = (value: string) =>
    document.querySelector<HTMLElement>(`[role=radio][value=${value}]`)!;

beforeEach(() => {
    vi.clearAllMocks();
    reset();
    features.now = { rooms: true, calls: false, pending: false };
    lists([]);
});

it('does not exist while rooms are switched off', async () => {
    features.now = { rooms: false, calls: false, pending: false };
    await render(<RoomsPage />, me).catch(() => {});
    expect(notFound).toHaveBeenCalled();
    expect(rooms.listRooms).not.toHaveBeenCalled();
});

it('shows own rooms with what is new, and invitations first', async () => {
    lists(
        [card({ unread: 3 })],
        [card({ id: 'room-2', name: 'Nhóm B2', joined: false })],
    );
    await render(<RoomsPage />, me);
    expect(text()).toContain('3 tin mới');
    expect(text().indexOf('Nhóm B2')).toBeLessThan(
        text().indexOf('Tối thứ Năm'),
    );
    rooms.dropInvite.mockResolvedValue({});
    await click('Từ chối lời mời vào Nhóm B2');
    expect(rooms.dropInvite).toHaveBeenCalledWith('room-2', 'me');
});

it('opens a new room and goes in', async () => {
    rooms.openRoom.mockResolvedValue(room({ id: 'room-9' }));
    await render(<RoomsPage />, me);
    await click('Tạo phòng');
    await click('Mở phòng');
    expect(text()).toContain('Hãy đặt tên phòng.');
    await write(labelled('Tên phòng'), '  Luyện nghe  ');
    await write(labelled('Số chỗ'), '51');
    await click('Mở phòng');
    expect(text()).toContain('Nhập số từ 2 đến 50.');
    await write(labelled('Số chỗ'), '12');
    await click('Mở phòng');
    expect(rooms.openRoom.mock.calls[0][0]).toEqual({
        name: 'Luyện nghe',
        description: undefined,
        privacy: 'PRIVATE',
        maxMembers: 12,
    });
    expect(router.push).toHaveBeenCalledWith('/rooms/room-9');
});

it('says why a room could not be opened', async () => {
    rooms.openRoom.mockRejectedValue(new ApiError(409, 'TOO_MANY_ROOMS'));
    await render(<RoomsPage />, me);
    await click('Tạo phòng');
    await write(labelled('Tên phòng'), 'Thứ sáu');
    await click('Mở phòng');
    expect(text()).toContain('Bạn đang mở 5 phòng.');
});

it('joins a public room, or says that the last seat is gone', async () => {
    rooms.discoverRooms.mockResolvedValue({
        rooms: [card({ id: 'room-3', name: 'Ai cũng vào', joined: false })],
        page: 0,
        size: 20,
        total: 1,
    });
    rooms.joinRoom.mockRejectedValueOnce(new ApiError(409, 'ROOM_FULL'));
    await render(<RoomsPage />, me);
    await click('Tham gia phòng Ai cũng vào');
    expect(toast.error.mock.calls[0][1]).toContain('Phòng đã đủ người');
    rooms.joinRoom.mockResolvedValue(room({ id: 'room-3' }));
    await click('Tham gia phòng Ai cũng vào');
    expect(router.push).toHaveBeenCalledWith('/rooms/room-3');
});

const search = async (typed: string) => {
    await write(field('Tìm theo tên, mã hoặc link phòng'), typed);
    await act(async () => new Promise((done) => setTimeout(done, 320)));
    await settle();
};
const submit = () =>
    act(async () => document.querySelector('form')!.requestSubmit());

it('finds a room by its name or its code in the same field', async () => {
    lists([card(), card({ id: 'room-5', name: 'Nhóm từ vựng' })]);
    await render(<RoomsPage />, me);
    await search('từ vựng');
    expect(rooms.discoverRooms).toHaveBeenLastCalledWith('từ vựng', 0);
    expect(text()).toContain('Nhóm từ vựng');
    expect(text()).not.toContain('Tối thứ Năm');
    expect(text()).toContain('Không có phòng nào khác khớp.');
    // It could be a name as well, so it is only offered.
    await search('abcd-efgh');
    const door = button('Tới phòng có mã ABCDEFGH')!;
    expect(door.getAttribute('href')).toBe('/rooms/join/ABCDEFGH');
    await submit();
    expect(router.push).not.toHaveBeenCalled();
    await search('https://bandup.vn/rooms/join/abcdefgh');
    expect(text()).not.toContain('Phòng đang mở');
    await submit();
    expect(router.push).toHaveBeenCalledWith('/rooms/join/ABCDEFGH');
});

it('shows a few own rooms first, and all of them when asked or searched', async () => {
    lists(
        ['a', 'b', 'c', 'd', 'e', 'f'].map((id) =>
            card({ id, name: `Phòng ${id}` }),
        ),
    );
    await render(<RoomsPage />, me);
    expect(text()).toContain('Phòng d');
    expect(text()).not.toContain('Phòng e');
    await search('phòng f');
    expect(text()).toContain('Phòng f');
    await search('');
    await click('Xem cả 6 phòng của bạn');
    expect(text()).toContain('Phòng e');
});

it('says what to do while no room is open', async () => {
    await render(<RoomsPage />, me);
    expect(text()).toContain('Chưa có phòng nào đang mở.');
    await click('Tạo phòng đầu tiên');
    expect(labelled('Tên phòng')).toBeDefined();
});

it('tells where the clock of a room is', async () => {
    const soon = new Date(Date.now() + 11.5 * 60_000).toISOString();
    const over = new Date(Date.now() - 1000).toISOString();
    lists([
        card({ id: 'a', phase: 'FOCUS', phaseEndsAt: soon }),
        card({ id: 'b', phase: 'LONG_BREAK', phaseEndsAt: soon }),
        card({ id: 'c', phase: 'FOCUS' }),
        card({ id: 'd', phase: 'FOCUS', phaseEndsAt: over }),
    ]);
    await render(<RoomsPage />, me);
    const rows = [...document.querySelectorAll('li')].map(
        ({ textContent }) => textContent,
    );
    expect(rows[0]).toContain('Đang tập trung, còn 12 phút');
    expect(rows[1]).toContain('Đang nghỉ, còn 12 phút');
    expect(rows[2]).toContain('Đang tập trung1 người');
    expect(rows[3]).toContain('50 phút học, 10 phút nghỉ');
});

it('shows the room behind a link and hands the code over', async () => {
    rooms.findRoom.mockResolvedValue(card({ joined: false }));
    rooms.joinRoom.mockResolvedValue(room());
    await render(<JoinPage code="abcdefgh" />, me);
    expect(rooms.findRoom).toHaveBeenCalledWith('ABCDEFGH');
    expect(text()).toContain('sẽ thấy tên hiển thị của bạn');
    await click('Tham gia phòng Tối thứ Năm');
    expect(rooms.joinRoom.mock.calls[0][0]).toEqual({
        id: 'room-1',
        code: 'ABCDEFGH',
    });
});

it('explains a link that no longer works', async () => {
    rooms.findRoom.mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await render(<JoinPage code="ZZZZZZZZ" />, me);
    await settle();
    expect(text()).toContain('Mã phòng không đúng');
});

it('shows how a room studies and when it meets next', async () => {
    rooms.listRooms.mockImplementation(async (view: string) =>
        view === 'MINE'
            ? [card({ nextPlanAt: new Date(Date.now() - 1000).toISOString() })]
            : [],
    );
    await render(<RoomsPage />, me);
    expect(text()).toContain('50 phút học, 10 phút nghỉ');
    expect(text()).toContain('Đang trong buổi học hẹn');
    expect(button('Thống kê')!.getAttribute('href')).toBe('/rooms/stats');
});

it('reports a room without going in', async () => {
    rooms.discoverRooms.mockResolvedValue({
        rooms: [
            card({ id: 'room-3', name: 'Bán đề', joined: false }),
            card({ id: 'room-4', name: 'Của tôi', joined: true }),
        ],
        page: 0,
        size: 20,
        total: 2,
    });
    await render(<RoomsPage />, me);
    expect(button('Báo cáo phòng Của tôi')).toBeUndefined();
    await click('Báo cáo phòng Bán đề');
    await click(reason('SPAM'));
    await click('Gửi báo cáo');
    expect(reports.sendReport.mock.calls[0][0]).toBe('room-3');
});
