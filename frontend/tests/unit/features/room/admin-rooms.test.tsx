// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import type { AdminReport, AdminRoom } from '@/features/room/api/admin';
import { AdminRooms } from '@/features/room/components/admin-rooms';
import { ApiError } from '@/lib/api/errors';
import { button, click, setup, text } from '../../render';

const api = vi.hoisted(() => ({
    getTotals: vi.fn(),
    listAdminRooms: vi.fn(),
    listReports: vi.fn(),
    listLocks: vi.fn(),
    listAlleys: vi.fn(),
    showOut: vi.fn(),
    closeAnyRoom: vi.fn(),
    handleReport: vi.fn(),
    deleteReported: vi.fn(),
    lockCalls: vi.fn(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));
vi.mock('@/features/room/api/admin', () => api);

const { render } = setup();
const page = <T,>(data: T[]) => ({
    data,
    meta: { page: 0, size: 20, total: data.length },
});
const totals = (calls = {}) => ({
    openRooms: 12,
    members: 40,
    present: 5,
    calling: 3,
    focusSeconds: 7_200,
    openReports: 1,
    openAlleys: 2,
    strolling: 7,
    calls: {
        month: '2026-12-01',
        mode: 'FULL',
        estimated: 120.4e9,
        measured: null,
        videoCap: 900e9,
        audioCap: 980e9,
        ...calls,
    },
});
const report = (change: Partial<AdminReport> = {}): AdminReport => ({
    id: 'report-1',
    kind: 'MESSAGE',
    roomId: 'room-1',
    roomName: 'Tối thứ Năm',
    alley: false,
    roomOpen: true,
    person: {
        userId: 'b',
        displayName: 'Bình',
        callLocked: false,
        alleyLocked: false,
    },
    messageText: '<b>Mua hàng</b>',
    messageShown: true,
    reason: 'SPAM',
    note: 'Nhiều lần rồi',
    reporterName: 'Chi',
    status: 'OPEN',
    createdAt: '2026-12-26T01:00:00Z',
    handledAt: null,
    handledByName: null,
    ...change,
});
const room: AdminRoom = {
    id: 'room-1',
    name: 'Tối thứ Năm',
    description: 'Đọc cùng nhau',
    privacy: 'PUBLIC',
    status: 'OPEN',
    hostName: 'An',
    members: 2,
    maxMembers: 8,
    present: 1,
    openReports: 1,
    createdAt: '2026-12-20T01:00:00Z',
    lastActiveAt: '2026-12-26T01:00:00Z',
};
const answer = async (yes: string) =>
    click(
        [
            ...document.querySelectorAll<HTMLElement>(
                '[role=alertdialog] button',
            ),
        ].find((one) => one.textContent === yes)!,
    );

beforeEach(() => {
    vi.resetAllMocks();
    history.replaceState(null, '', '/admin/rooms');
    api.getTotals.mockResolvedValue(totals());
    api.listReports.mockResolvedValue(page([report()]));
    api.listAdminRooms.mockResolvedValue(page([room]));
    api.listLocks.mockResolvedValue([]);
    api.listAlleys.mockResolvedValue([]);
});

it('shows this month against both caps', async () => {
    await render(<AdminRooms />);
    expect(text()).toContain('120,4 GB');
    expect(text()).toContain('Tới 900 GB thì mọi phòng chỉ còn tiếng, tới 980');
    expect(text()).toContain('Nhà cung cấp chưa cho số đo.');
    const meter = document.querySelector('[role=meter]')!;
    expect(meter.getAttribute('aria-valuetext')).toBe('120,4 GB');
});

it('trusts the larger number and names the mode', async () => {
    api.getTotals.mockResolvedValue(
        totals({ mode: 'AUDIO_ONLY', measured: 905e9 }),
    );
    await render(<AdminRooms />);
    expect(text()).toContain('Chỉ còn tiếng');
    expect(text()).toContain('905 GB');
});

it('handles a report, and asks before anything that cannot be undone', async () => {
    await render(<AdminRooms />);
    expect(text()).toContain('Tin nhắn của Bình ở phòng Tối thứ Năm');
    // What somebody wrote stays text.
    expect(text()).toContain('<b>Mua hàng</b>');
    await click('Xoá tin');
    expect(api.deleteReported).not.toHaveBeenCalled();
    await answer('Xoá tin');
    expect(api.deleteReported).toHaveBeenCalledWith('report-1');
    await click('Khoá gọi video');
    await answer('Khoá gọi video');
    expect(api.lockCalls).toHaveBeenCalledWith('b', true);
    await click('Đóng phòng');
    await answer('Đóng phòng');
    expect(api.closeAnyRoom).toHaveBeenCalledWith('room-1');
    // "Đã xử lý" is a view too.
    await click(
        [...document.querySelectorAll<HTMLElement>('li button')].find(
            (one) => one.textContent === 'Đã xử lý',
        )!,
    );
    expect(api.handleReport).toHaveBeenCalledWith('report-1', 'RESOLVED');
});

it('says why something did not work', async () => {
    api.handleReport.mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await render(<AdminRooms />);
    await click('Bỏ qua');
    expect(toast.error).toHaveBeenCalledOnce();
});

it('forgets who reported, but keeps what was done', async () => {
    api.listReports.mockResolvedValue(
        page([
            report({
                status: 'RESOLVED',
                reporterName: null,
                messageText: null,
                messageShown: false,
                note: null,
                handledAt: '2026-12-26T02:00:00Z',
                handledByName: 'Dũng',
            }),
        ]),
    );
    history.replaceState(null, '', '/admin/rooms?view=handled');
    await render(<AdminRooms />);
    expect(api.listReports.mock.calls[0][0]).toMatchObject({ handled: true });
    expect(text()).toContain('Người báo: không còn lưu');
    expect(text()).toContain('Dũng đã xử lý');
    expect(button('Xoá tin')).toBeUndefined();
    await click('Mở lại');
    expect(api.handleReport).toHaveBeenCalledWith('report-1', 'OPEN');
});

it('finds and closes a room', async () => {
    history.replaceState(null, '', '/admin/rooms?view=rooms&title=tối');
    await render(<AdminRooms />);
    expect(api.listAdminRooms.mock.calls[0][0]).toEqual({
        q: 'tối',
        status: 'OPEN',
        page: 0,
        size: 20,
    });
    expect(text()).toContain('2/8, 1 đang ở đây');
    await click('Đóng phòng: Đóng phòng Tối thứ Năm?');
    await answer('Đóng phòng');
    expect(api.closeAnyRoom).toHaveBeenCalledWith('room-1');
    await click('Đã đóng');
    expect(api.listAdminRooms.mock.calls.at(-1)![0]).toMatchObject({
        status: 'CLOSED',
        q: 'tối',
    });
});

it('lets somebody call again', async () => {
    api.listLocks.mockResolvedValue([
        {
            userId: 'b',
            displayName: 'Bình',
            lockedByName: 'Dũng',
            automatic: false,
            createdAt: '2026-12-26T02:00:00Z',
        },
    ]);
    history.replaceState(null, '', '/admin/rooms?view=locks');
    await render(<AdminRooms />);
    await click('Mở khoá gọi: Bình');
    expect(api.lockCalls).toHaveBeenCalledWith('b', false);
});

it('says when reports silenced somebody in the alley', async () => {
    api.listReports.mockResolvedValue(
        page([
            report({
                kind: 'USER',
                alley: true,
                roomName: 'Alley',
                person: {
                    userId: 'b',
                    displayName: 'Bình',
                    callLocked: false,
                    alleyLocked: true,
                },
            }),
        ]),
    );
    api.listLocks.mockResolvedValue([
        {
            userId: 'b',
            displayName: 'Bình',
            lockedByName: null,
            automatic: true,
            createdAt: '2026-12-26T02:00:00Z',
        },
    ]);
    await render(<AdminRooms />);
    expect(text()).toContain('Bình ở phòng Hẻm');
    expect(text()).toContain('mic và chat trong hẻm đang tự khoá');
    // Nobody runs an alley, and it closes by itself.
    expect(button('Đóng phòng')).toBeUndefined();
    await click('Khoá gọi');
    expect(text()).toContain('vì 3 người báo cáo');
});

it('shows somebody out of an alley', async () => {
    api.listAlleys.mockResolvedValue([
        {
            id: 'alley-1',
            createdAt: '2026-12-26T02:00:00Z',
            people: [
                {
                    userId: 'b',
                    displayName: 'Bình',
                    joinedAt: '2026-12-26T02:00:00Z',
                },
            ],
        },
    ]);
    history.replaceState(null, '', '/admin/rooms?view=alleys');
    await render(<AdminRooms />);
    expect(text()).toContain('đang trong hẻm7');
    expect(text()).toContain('1 người trong hẻm');
    await click('Mời ra');
    expect(api.showOut).not.toHaveBeenCalled();
    await answer('Mời ra');
    expect(api.showOut).toHaveBeenCalledWith('alley-1', 'b');
});
