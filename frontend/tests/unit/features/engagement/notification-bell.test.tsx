// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { Workspace } from '@/components/workspace';
import type { Notification } from '@/features/engagement/api/notifications';
import { NotificationBell } from '@/features/engagement/components/notification-bell';
import { useUnread } from '@/lib/notifications/use-unread';
import { ApiError } from '@/lib/api/errors';
import { button, click, settle, setup, text } from '../../render';

const api = vi.hoisted(() => ({
    listNotifications: vi.fn(),
    markRead: vi.fn(),
}));
const client = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/features/engagement/api/notifications', () => api);
vi.mock('@/lib/api/client', () => ({ apiClient: client }));

const { render } = setup();
const one = (id: string, more: Partial<Notification> = {}): Notification => ({
    id,
    type: 'TEST_RETURNED',
    occurredAt: '2026-12-25T03:00:00Z',
    read: false,
    testId: `test-${id}`,
    packageId: null,
    itemCount: null,
    title: `Đề ${id}`,
    note: null,
    planName: null,
    endsAt: null,
    roomId: null,
    roomName: null,
    personName: null,
    startsAt: null,
    ...more,
});
const page = (data: Notification[], total = data.length, at = 0) => ({
    data,
    meta: { page: at, size: 10, total },
});
const unread = (count: number) =>
    client.get.mockResolvedValue({ data: { data: { unread: count } } });

/** What the shell does for every page. */
function Watch() {
    useUnread({ watch: true });
    return null;
}
const bell = (
    <>
        <Watch />
        <NotificationBell />
    </>
);

beforeEach(() => {
    vi.resetAllMocks();
    unread(2);
    api.markRead.mockResolvedValue(undefined);
});

it('counts what is unread and opens the right page', async () => {
    api.listNotifications.mockResolvedValue(
        page([
            one('a', { note: '<b>Câu 3</b> sai' }),
            one('b', { type: 'TEST_ARCHIVED', read: true }),
            one('d', {
                type: 'PACKAGE_RETRACTED',
                testId: null,
                packageId: 'p-1',
                itemCount: 38,
                title: 'Sách X',
            }),
            one('c', {
                type: 'PLAN_ENDING',
                testId: null,
                title: null,
                planName: 'Pro',
                endsAt: '2026-12-29T03:00:00Z',
            }),
        ]),
    );
    await render(bell);
    await click('Thông báo, 2 chưa đọc');
    expect(text()).toContain('Đề “Đề a” được trả về để sửa');
    expect(text()).toContain('38 mục của lô “Sách X” đã bị gỡ');
    // What a reviewer wrote is text, never markup.
    expect(text()).toContain('<b>Câu 3</b> sai');
    expect(text()).toMatch(/Gói Pro hết hạn lúc .*29\/12/);
    const links = [...document.querySelectorAll('[role=menuitem][href]')];
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
        '/my/tests/test-a',
        '/my/tests/test-b',
        '/my/packages/p-1',
        '/account/plan',
    ]);
    await click(links[1] as HTMLElement);
    expect(api.markRead).not.toHaveBeenCalled();
});

it('marks one as read by opening it', async () => {
    api.listNotifications.mockResolvedValue(page([one('a')]));
    await render(bell);
    await click('Thông báo, 2 chưa đọc');
    unread(1);
    await click('Đề “Đề a”');
    expect(api.markRead).toHaveBeenCalledWith('a');
    expect(button('Thông báo, 1 chưa đọc')).toBeDefined();
});

it('marks all as read and stays open', async () => {
    api.listNotifications.mockResolvedValue(page([one('a'), one('b')]));
    await render(bell);
    await click('Thông báo, 2 chưa đọc');
    unread(0);
    api.listNotifications.mockResolvedValue(
        page([one('a', { read: true }), one('b', { read: true })]),
    );
    await click('Đánh dấu tất cả đã đọc');
    expect(api.markRead).toHaveBeenCalledWith(undefined);
    expect(text()).toContain('Đề “Đề b”');
    expect(button('Đánh dấu tất cả đã đọc')).toBeUndefined();
    expect(text()).not.toContain('chưa đọc');
});

it('shows more without repeating what moved to the next page', async () => {
    api.listNotifications.mockImplementation(async (at: number) =>
        at
            ? page([one('j'), one('k')], 12, 1)
            : page(
                  [...'abcdefghij'].map((id) => one(id)),
                  12,
              ),
    );
    await render(bell);
    await click('Thông báo, 2 chưa đọc');
    await click('Xem thêm');
    expect(document.querySelectorAll('[role=menuitem][href]')).toHaveLength(11);
    expect(button('Xem thêm')).toBeUndefined();
});

it('says when there is nothing, and when it cannot be read', async () => {
    unread(0);
    api.listNotifications.mockRejectedValueOnce(
        new ApiError(500, 'SERVICE_UNAVAILABLE'),
    );
    await render(bell);
    await click('Thông báo');
    expect(text()).toContain('Hệ thống đang gián đoạn');
    api.listNotifications.mockResolvedValue(page([]));
    await click('Thử lại');
    expect(text()).toContain('Chưa có gì mới');
});

it('tells a phone on the button that opens the menu', async () => {
    await render(
        <>
            <Watch />
            <Workspace title="Trang">nội dung</Workspace>
        </>,
    );
    await settle();
    expect(button('Mở menu. Thông báo, 2 chưa đọc')).toBeDefined();
});

it('names the friend, the room and the study time', async () => {
    api.listNotifications.mockResolvedValue(
        page([
            one('a', {
                type: 'ROOM_INVITATION',
                testId: null,
                title: null,
                roomId: 'room-1',
                roomName: 'Tối thứ Năm',
                personName: 'Bình',
                endsAt: '2027-01-02T03:00:00Z',
            }),
            one('b', {
                type: 'STUDY_REMINDER',
                testId: null,
                title: 'Luyện Đọc',
                roomId: 'room-1',
                roomName: 'Tối thứ Năm',
                startsAt: '2026-12-26T13:00:00Z',
            }),
        ]),
    );
    await render(bell);
    await click('Thông báo, 2 chưa đọc');
    expect(text()).toContain('Bình mời bạn vào phòng Tối thứ Năm');
    expect(text()).toContain('Luyện Đọc ở phòng Tối thứ Năm bắt đầu lúc');
    expect(button('Bình mời bạn')!.getAttribute('href')).toBe('/rooms');
    expect(button('Luyện Đọc ở phòng')!.getAttribute('href')).toBe(
        '/rooms/room-1',
    );
});
