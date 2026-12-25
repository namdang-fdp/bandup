// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { FriendButtons } from '@/features/community/components/friend-buttons';
import { FriendsPage } from '@/features/community/components/friends-page';
import { ApiError } from '@/lib/api/errors';
import { button, click, setup, settle, text, write } from '../../render';

const api = vi.hoisted(() => ({
    getFriends: vi.fn(),
    searchLearners: vi.fn(),
    getFriend: vi.fn(),
    changeFriend: vi.fn(),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/features/community/api/friends', () => api);
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const { render } = setup();
const person = (name: string, relation: string) => ({
    id: name.toLowerCase(),
    displayName: name,
    handle: `${name.toLowerCase()}-page`,
    avatarUrl: null,
    relation,
});
const shown = { profile: { visible: true } };
const hidden = { profile: { visible: false } };
const dialog = () => document.querySelector<HTMLElement>('[role=alertdialog]')!;
const confirm = (label: string) =>
    click(
        [...dialog().querySelectorAll('button')].find(
            ({ textContent }) => textContent === label,
        )!,
    );

beforeEach(() => {
    vi.resetAllMocks();
    api.getFriends.mockResolvedValue([
        person('Tuan', 'FRIENDS'),
        person('Ha', 'RECEIVED'),
        person('Lan', 'SENT'),
        person('Xau', 'BLOCKED'),
    ]);
    api.changeFriend.mockResolvedValue({});
});

it('sorts everyone by what they are and offers what fits', async () => {
    await render(<FriendsPage />, shown);
    expect(text()).toContain('Lời mời kết bạn (1)');
    expect(text()).toContain('Bạn của bạn (1)');
    for (const name of [
        'Đồng ý: Ha',
        'Từ chối: Ha',
        'Huỷ kết bạn: Tuan',
        'Huỷ lời mời: Lan',
        'Bỏ chặn: Xau',
    ])
        expect(button(name)).toBeDefined();
    api.getFriends.mockResolvedValue([person('Ha', 'FRIENDS')]);
    await click('Đồng ý: Ha');
    expect(api.changeFriend.mock.calls[0][0]).toEqual({
        id: 'ha',
        action: 'accept',
    });
    expect(text()).not.toContain('Lời mời kết bạn');
    expect(button('Huỷ kết bạn: Ha')).toBeDefined();
});

it('asks before ending a friendship', async () => {
    await render(<FriendsPage />, shown);
    await click('Huỷ kết bạn: Tuan');
    expect(api.changeFriend).not.toHaveBeenCalled();
    await confirm('Thôi');
    expect(api.changeFriend).not.toHaveBeenCalled();
    await click('Huỷ kết bạn: Tuan');
    await confirm('Huỷ kết bạn');
    expect(api.changeFriend.mock.calls[0][0]).toEqual({
        id: 'tuan',
        action: 'remove',
    });
});

it('searches after a pause, also for a pasted link', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
        api.getFriends.mockResolvedValue([]);
        api.searchLearners.mockResolvedValue([person('Minh', 'NONE')]);
        await render(<FriendsPage />, shown);
        expect(text()).toContain('Chưa có ai ở đây');
        const input = document.querySelector('input')!;
        const pause = () => act(() => vi.advanceTimersByTimeAsync(301));
        await write(input, 'mi');
        await pause();
        expect(api.searchLearners).not.toHaveBeenCalled();
        await write(input, 'https://bandup.example/u/minh-page ');
        expect(api.searchLearners).not.toHaveBeenCalled();
        await pause();
        await settle();
        expect(api.searchLearners.mock.calls).toEqual([['minh-page']]);
        expect(text()).toContain('Tìm thấy 1 người');
        expect(button('Kết bạn: Minh')).toBeDefined();
    } finally {
        vi.useRealTimers();
    }
});

it('keeps the lists of a hidden learner but offers only steps back', async () => {
    await render(<FriendsPage />, hidden);
    expect(document.querySelector('input')).toBeNull();
    expect(button('Mở Cài đặt')!.getAttribute('href')).toBe(
        '/account/settings',
    );
    expect(button('Đồng ý: Ha')).toBeUndefined();
    expect(button('Từ chối: Ha')).toBeDefined();
    expect(button('Huỷ kết bạn: Tuan')).toBeDefined();
});

it('says when the other one is gone and reads the list again', async () => {
    api.changeFriend.mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await render(<FriendsPage />, shown);
    api.getFriends.mockResolvedValue([]);
    await click('Đồng ý: Ha');
    expect(toast.error.mock.calls[0][1]).toContain('Không còn thấy');
    expect(text()).toContain('Chưa có ai ở đây');
});

it('offers to know or block a learner on their page', async () => {
    api.getFriend.mockResolvedValue(person('Minh', 'NONE'));
    await render(<FriendButtons id="minh" />, shown);
    button('Kết bạn: Minh')!.focus();
    api.getFriend.mockResolvedValue(person('Minh', 'SENT'));
    await click('Kết bạn: Minh');
    expect(api.changeFriend.mock.calls[0][0].action).toBe('request');
    expect(document.activeElement).toBe(button('Huỷ lời mời: Minh'));
    button('Chặn: Minh')!.focus();
    await click('Chặn: Minh');
    expect(text()).toContain('không mở được trang của bạn');
    api.getFriend.mockResolvedValue(person('Minh', 'BLOCKED'));
    await confirm('Chặn');
    expect(api.changeFriend.mock.calls[1][0].action).toBe('block');
    expect(document.activeElement).toBe(button('Bỏ chặn: Minh'));
    expect(button('Chặn: Minh')).toBeUndefined();
});

it('sends a hidden reader to the switch, and shows nothing without a relation', async () => {
    api.getFriend.mockResolvedValue(person('Minh', 'NONE'));
    await render(<FriendButtons id="minh" />, hidden);
    expect(button('Bật trang công khai')!.getAttribute('href')).toBe(
        '/account/settings',
    );
    expect(button('Kết bạn: Minh')).toBeUndefined();
    expect(button('Chặn: Minh')).toBeDefined();
    api.getFriend.mockRejectedValue(new ApiError(404, 'NOT_FOUND'));
    await render(<FriendButtons id="other" />, shown);
    expect(document.querySelector('button')).toBeNull();
});
