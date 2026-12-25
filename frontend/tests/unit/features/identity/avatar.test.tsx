// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/identity/api/identity';
import { AvatarButton } from '@/features/identity/components/avatar-button';
import { UserAvatar } from '@/features/identity/components/user-avatar';
import { toSquare } from '@/features/identity/utils/square';
import { sendToStorage } from '@/lib/api/storage';
import { attach, click, settle, setup } from '../../render';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/features/identity/api/identity');
vi.mock('@/features/identity/utils/square');
vi.mock('@/lib/api/storage');
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const { render } = setup();
const form = {
    key: 'tmp/avatar/1',
    url: 'https://files.test/bucket',
    fields: {},
    expiresAt: '2026-12-25T00:00:00Z',
};
const at = (file: string, signature: number) =>
    ({ avatarUrl: `https://files.test/${file}?s=${signature}` }) as api.Profile;
const image = () => document.querySelector('img');
const fail = async () => {
    await act(async () => image()!.dispatchEvent(new Event('error')));
    await settle();
};
const input = () => document.querySelector<HTMLInputElement>('input')!;
const photo = new File(['x'], 'a.png', { type: 'image/png' });

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            observe() {}
            disconnect() {}
        },
    );
});

it('sends the small square, then saves it', async () => {
    const square = new Blob(['small']);
    vi.mocked(toSquare).mockResolvedValue(square);
    vi.mocked(api.createAvatarUpload).mockResolvedValue(form);
    vi.mocked(api.saveAvatar).mockResolvedValue(at('new', 1));
    await render(<AvatarButton />, { profile: { avatarUrl: null } });
    await attach(input(), photo);
    expect(sendToStorage).toHaveBeenCalledWith(form, square);
    expect(api.saveAvatar).toHaveBeenCalledWith('tmp/avatar/1');
    expect(toast.success).toHaveBeenCalledOnce();
});

it('refuses a file that is no picture, and sends nothing', async () => {
    vi.mocked(toSquare).mockRejectedValue(new Error());
    await render(<AvatarButton />, { profile: { avatarUrl: null } });
    await attach(input(), photo);
    expect(toast.error).toHaveBeenCalledWith(
        'Không đọc được ảnh này',
        expect.any(String),
    );
    expect(api.createAvatarUpload).not.toHaveBeenCalled();
});

it('does not save a file that storage refused', async () => {
    vi.mocked(toSquare).mockResolvedValue(new Blob());
    vi.mocked(api.createAvatarUpload).mockResolvedValue(form);
    vi.mocked(sendToStorage).mockRejectedValue(new Error());
    await render(<AvatarButton />, { profile: { avatarUrl: null } });
    await attach(input(), photo);
    expect(api.saveAvatar).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledOnce();
});

it('removes the picture', async () => {
    vi.mocked(api.deleteAvatar).mockResolvedValue({} as api.Profile);
    await render(<AvatarButton />, { profile: at('a', 1) });
    await click('Đổi ảnh đại diện');
    await click('Xoá ảnh');
    expect(api.deleteAvatar).toHaveBeenCalledOnce();
});

it('keeps the link it has while the file is the same', async () => {
    await render(<UserAvatar size={40} />, { profile: at('a', 1) });
    await render(<UserAvatar size={40} />, { profile: at('a', 2) });
    expect(image()!.src).toContain('a?s=1');
    await render(<UserAvatar size={40} />, { profile: at('b', 3) });
    expect(image()!.src).toContain('b?s=3');
});

it('asks for a new link once when the old one expired, then draws the face', async () => {
    vi.mocked(api.getProfile).mockResolvedValue(at('a', 2));
    await render(<UserAvatar size={40} />, { profile: at('a', 1) });
    await fail();
    expect(image()!.src).toContain('a?s=2');
    await fail();
    expect(image()).toBeNull();
    expect(document.querySelector('svg')).not.toBeNull();
    expect(api.getProfile).toHaveBeenCalledOnce();
});
