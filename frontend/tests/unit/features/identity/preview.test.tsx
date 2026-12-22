// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { Preview } from '@/features/identity/components/preview';
import { Profile } from '@/features/identity/components/profile';
import { AdminUsers } from '@/features/identity/components/admin-users';
import { ForgotPassword } from '@/features/identity/components/recovery';

vi.mock('@/features/identity/fonts', () => ({ fontVariables: '' }));
vi.mock('next/navigation', () => ({
    usePathname: () => '/account',
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

let root: ReturnType<typeof createRoot>;
beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(async () => {
    await act(() => root.unmount());
    document.body.replaceChildren();
    vi.unstubAllGlobals();
});
async function click(label: string) {
    const target = Array.from(document.querySelectorAll('button')).find(
        (el) => el.textContent === label,
    );
    expect(target).toBeDefined();
    await act(() => target!.click());
}
it('switches locale without overwriting the AI language or the selected target', async () => {
    await act(() =>
        root.render(
            <Preview>
                <Profile />
            </Preview>,
        ),
    );
    await click('C1');
    await click('EN');
    expect(document.querySelector('h1')?.textContent).toBe('Settings');
    expect(
        Array.from(
            document.querySelectorAll('[aria-pressed=true]'),
            (el) => el.textContent,
        ),
    ).toEqual(['C1', 'Tiếng Việt']);
    await click('Cancel');
    expect(document.querySelector('[aria-pressed=true]')?.textContent).toBe(
        'B2',
    );
});
it('keeps the current user read-only and paginates sample users', async () => {
    await act(() =>
        root.render(
            <Preview>
                <AdminUsers />
            </Preview>,
        ),
    );
    const rows = document.querySelectorAll('.member:not(.headings)');
    expect(rows).toHaveLength(5);
    expect(rows[0].querySelector('button')).toBeNull();
    await act(() =>
        document
            .querySelector<HTMLButtonElement>('[aria-label="Trang sau"]')!
            .click(),
    );
    expect(document.querySelectorAll('.member:not(.headings)')).toHaveLength(3);
});
it('previews a reset link without sending a request or saving the email', async () => {
    const request = vi.fn();
    vi.stubGlobal('fetch', request);
    await act(() =>
        root.render(
            <Preview>
                <ForgotPassword />
            </Preview>,
        ),
    );
    document.querySelector('input')!.value = 'demo@example.test';
    await click('Gửi đường dẫn');
    expect(document.querySelector('a[href="/reset-password"]')).not.toBeNull();
    expect(request).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
});
