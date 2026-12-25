// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import * as admin from '@/features/identity/api/admin';
import * as api from '@/features/identity/api/identity';
import { PersonalPage } from '@/features/identity/components/personal-page';
import { PublicPage } from '@/features/identity/components/public-page';
import { PublicPageCard } from '@/features/identity/components/public-page-card';
import { toHandle } from '@/features/identity/utils/handle';
import { ApiError } from '@/lib/api/errors';
import { button, click, setup, settle, text, write } from '../../render';

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/features/identity/api/identity');
vi.mock('@/features/identity/api/admin');
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const { render } = setup();
const page = {
    id: 'learner-2',
    handle: 'minh-anh',
    displayName: 'Minh Anh',
    avatarUrl: null,
    coverUrl: null,
    bio: '<b>Học</b> https://example.test',
    joinedMonth: '2026-12',
};
const profile = {
    displayName: 'Đỗ Minh Ánh',
    handle: null,
    handleChangeableAt: null,
    bio: null,
    visible: false,
    avatarUrl: null,
    coverUrl: null,
    joinedAt: '2026-12-24T03:00:00Z',
};
const field = <T extends HTMLElement>(selector: string) =>
    document.querySelector<T>(selector)!;
const handle = () => field<HTMLInputElement>('input[name=handle]');
const bio = () => field<HTMLTextAreaElement>('textarea');
const visible = () => field<HTMLButtonElement>('[role=switch]');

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

it('makes a first address from a name', () => {
    expect(toHandle('Đỗ Minh Ánh')).toBe('do-minh-anh');
    expect(toHandle('  An!  ')).toBe('');
    expect(toHandle('李小龙')).toBe('');
    expect(toHandle(`${'a'.repeat(29)} b`)).toBe('a'.repeat(29));
});

it('shows the introduction as plain text', async () => {
    vi.mocked(api.getPublicPage).mockResolvedValue(page);
    await render(<PublicPage handle="minh-anh" />);
    expect(text()).toContain('<b>Học</b> https://example.test');
    expect(document.querySelector('a[href*="example.test"]')).toBeNull();
    expect(text()).toContain('Tham gia tháng 12');
    expect(button('Báo trang này')!.getAttribute('href')).toContain('minh-anh');
    expect(button('Gỡ nội dung')).toBeUndefined();
});

it('draws a cover that does not tell the goal', async () => {
    vi.mocked(api.getPublicPage).mockResolvedValue(page);
    const goal = { ...profile, targetLevel: 'C1' };
    const drawing = () =>
        decodeURIComponent(field<HTMLImageElement>('img').src);
    await render(<PublicPage handle="minh-anh" />, { profile: goal });
    expect(drawing()).toContain('hill-0');
    await render(<PersonalPage results={null}>{null}</PersonalPage>, {
        profile: goal,
    });
    expect(drawing()).toContain('hill-3');
});

it('drops a page from memory once it is hidden', async () => {
    vi.mocked(api.getPublicPage).mockResolvedValueOnce(page);
    const client = await render(<PublicPage handle="minh-anh" />);
    expect(text()).toContain('Minh Anh');
    vi.mocked(api.getPublicPage).mockRejectedValue(
        new ApiError(404, 'NOT_FOUND'),
    );
    await client.invalidateQueries();
    await settle();
    expect(text()).toContain('404');
    expect(text()).not.toContain('Minh Anh');
});

it('lets administrators take a page down after asking', async () => {
    vi.mocked(api.getPublicPage).mockResolvedValue(page);
    await render(<PublicPage handle="minh-anh" />, {
        permissions: ['user:manage'],
    });
    await click('Gỡ nội dung');
    expect(admin.clearPublicPage).not.toHaveBeenCalled();
    await click(
        field<HTMLElement>('[role=dialog]').querySelector<HTMLElement>(
            'button:not([data-slot=dialog-close])',
        )!,
    );
    expect(vi.mocked(admin.clearPublicPage).mock.calls[0][0]).toBe('learner-2');
});

it('needs a saved address before the switch works', async () => {
    vi.mocked(api.updatePublicPage).mockResolvedValue(profile as never);
    await render(<PublicPageCard />, { profile });
    expect(visible().disabled).toBe(true);
    expect(handle().value).toBe('do-minh-anh');
    await write(handle(), 'Sai tên');
    await click('Lưu trang công khai');
    expect(api.updatePublicPage).not.toHaveBeenCalled();
    expect(text()).toContain('3 đến 30');
    await write(handle(), ' Minh-Anh ');
    await write(bio(), 'Dòng một\n\ndòng hai ');
    await click('Lưu trang công khai');
    expect(vi.mocked(api.updatePublicPage).mock.calls[0][0]).toEqual({
        handle: 'minh-anh',
        bio: 'Dòng một dòng hai',
    });
});

it('hides at once, without the save button and without unsaved text', async () => {
    vi.mocked(api.updateVisibility).mockResolvedValue(profile as never);
    await render(<PublicPageCard />, {
        profile: { ...profile, handle: 'minh-anh', visible: true },
    });
    await write(bio(), 'chưa lưu');
    await click(visible());
    expect(vi.mocked(api.updateVisibility).mock.calls[0][0]).toBe(false);
    expect(api.updatePublicPage).not.toHaveBeenCalled();
    expect(bio().value).toBe('chưa lưu');
});

it('says when the address can change again', async () => {
    await render(<PublicPageCard />, {
        profile: {
            ...profile,
            handle: 'minh-anh',
            handleChangeableAt: '2027-01-24T00:00:00Z',
        },
    });
    expect(handle().disabled).toBe(true);
    expect(text()).toContain('24 tháng 1, 2027');
});
