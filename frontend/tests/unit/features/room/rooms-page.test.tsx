// @vitest-environment jsdom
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

it('takes a code as people paste it', async () => {
    await render(<RoomsPage />, me);
    expect(button('Tới phòng')!.disabled).toBe(true);
    await write(field('Nhập mã phòng'), 'abcd-efgh');
    await click('Tới phòng');
    expect(router.push).toHaveBeenCalledWith('/rooms/join/ABCDEFGH');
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
