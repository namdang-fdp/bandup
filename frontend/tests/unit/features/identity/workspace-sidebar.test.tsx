// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PasswordInput } from '@/components/ui/password-input';
import { WorkspaceShell } from '@/features/identity/components/workspace-shell';
import { AccountContext } from '@/lib/auth/use-account';
import { pulseKey } from '@/lib/control/use-pulse';
import { makeQueryClient } from '@/providers/query-client';
import messages from '../../../../messages/vi.json';

const path = vi.hoisted(() => ({ now: '/account' }));
const billing = vi.hoisted(() => ({ plan: undefined as object | undefined }));
vi.mock('@/lib/billing/use-my-plan', () => ({
    useMyPlan: () => ({ data: billing.plan }),
}));
vi.mock('next/navigation', () => ({
    usePathname: () => path.now,
    useRouter: () => ({}),
    useParams: () => ({}),
}));

vi.mock('@/lib/notifications/use-unread', () => ({ useUnread: () => 0 }));

const scrolled = vi.fn();
let root: Root;
let container: HTMLElement;
beforeEach(() => {
    billing.plan = undefined;
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
    }));
    Element.prototype.scrollIntoView = scrolled;
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
});
afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

async function open(
    href: string,
    permissions: string[],
    adminAccess = 'NONE',
    client = makeQueryClient(),
) {
    path.now = href;
    const account = {
        session: { id: 'user-1', permissions, adminAccess },
        profile: { displayName: 'Demo' },
    } as unknown as React.ContextType<typeof AccountContext>;
    await act(async () =>
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <QueryClientProvider client={client}>
                    <AccountContext.Provider value={account}>
                        <WorkspaceShell>page</WorkspaceShell>
                    </AccountContext.Provider>
                </QueryClientProvider>
            </NextIntlClientProvider>,
        ),
    );
}
const links = () =>
    [...container.querySelectorAll('nav a')].map((a) => a.getAttribute('href'));
const current = () =>
    [...container.querySelectorAll('nav [aria-current=page]')].map((a) =>
        a.getAttribute('href'),
    );

it('marks the open page and keeps the same sidebar between pages', async () => {
    await open('/practice', []);
    expect(current()).toEqual(['/practice']);
    const nav = container.querySelector('nav');
    await open('/decks', []);
    expect(current()).toEqual(['/decks']);
    // A low window may not show it otherwise.
    expect(scrolled.mock.contexts.at(-1)).toBe(
        container.querySelector('a[href="/decks"]'),
    );
    expect(container.querySelector('nav')).toBe(nav);
});

it('shows the open page again when items that come later move it', async () => {
    await open('/decks', []);
    scrolled.mockClear();
    await open('/decks', []);
    expect(scrolled).not.toHaveBeenCalled();
    await open('/decks', ['content:write']);
    expect(scrolled).toHaveBeenCalledTimes(1);
});

it('gives an administrator pages for managing and none for learning', async () => {
    await open('/account', []);
    expect(links()).not.toContain('/admin');
    await open(
        '/admin/users/some-id',
        ['user:manage', 'billing:manage', 'content:review'],
        'GRANTED',
    );
    expect(current()).toEqual(['/admin/users']);
    expect(links()).toEqual(
        expect.arrayContaining(['/admin', '/admin/money', '/admin/tests']),
    );
    expect(links()).not.toContain('/home');
    expect(links()).not.toContain('/practice');
});

it('keeps an administrator out of the learner menu while they must sign in again', async () => {
    await open('/admin', [], 'REAUTH_REQUIRED');
    expect(links()).toEqual(['/admin']);
});

it('shows an open eye only while the password can be read', async () => {
    await act(async () =>
        root.render(<PasswordInput showLabel="show" hideLabel="hide" />),
    );
    const icon = () => container.querySelector('button svg')!.innerHTML;
    const hidden = icon();
    // The struck-through eye has the diagonal line.
    expect(hidden).toContain('m2 2 20 20');
    await act(async () => container.querySelector('button')!.click());
    expect(container.querySelector('input')!.type).toBe('text');
    expect(icon()).not.toContain('m2 2 20 20');
});

it('offers tests to authors and the queue to reviewers', async () => {
    await open('/account', []);
    expect(links()).not.toContain('/my/tests');
    await open('/account', ['content:write']);
    expect(links()).toContain('/my/tests');
    expect(links()).not.toContain('/admin/tests');
    expect(links()).not.toContain('/admin/lessons');
    await open('/account', ['content:review']);
    expect(links()).toContain('/admin/tests');
    expect(links()).toContain('/admin/lessons');
});

it('offers the blog to everyone, writing to authors and the queue to reviewers', async () => {
    await open('/blog/some-article', []);
    expect(current()).toEqual(['/blog']);
    expect(links()).not.toContain('/my/posts');
    await open('/my/posts/some-id', ['blog:write']);
    expect(current()).toEqual(['/my/posts']);
    expect(links()).not.toContain('/admin/blog');
    await open('/admin/blog/reports', ['blog:review']);
    expect(current()).toEqual(['/admin/blog']);
});

it('keeps the account pages in the menu of the avatar', async () => {
    await open('/account/security', []);
    expect(current()).toEqual([]);
    expect(links()).not.toContain('/account');
    const trigger = container.querySelector<HTMLElement>(
        '[data-sidebar=footer] button',
    )!;
    expect(trigger.dataset.active).toBe('true');
    await act(async () =>
        trigger.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
        ),
    );
    const pages = [...document.querySelectorAll('[role=menu] a')];
    expect(pages.map((page) => page.getAttribute('href'))).toEqual([
        '/account',
        '/account/settings',
        '/account/plan',
    ]);
    expect(pages.map((page) => page.getAttribute('aria-current'))).toEqual([
        null,
        'page',
        null,
    ]);
    const items = [...document.querySelectorAll('[role=menuitem]')];
    expect(items.map((item) => item.textContent)).toEqual([
        'Trang cá nhân',
        'Cài đặt',
        'Gói của tôi',
        'English',
        'Đăng xuất',
    ]);
});

it('starts with the home page, for everyone', async () => {
    await open('/practice/some-test', []);
    expect(links()).toEqual([
        '/home',
        '/practice',
        '/mock-exams',
        '/listening',
        '/speaking',
        '/attempts',
        '/progress',
        '/review',
        '/decks',
        '/ideas',
        '/achievements',
        '/league',
        '/friends',
        '/blog',
    ]);
    expect(current()).toEqual(['/practice']);
    await open('/listening', []);
    expect(current()).toEqual(['/listening']);
    await open('/attempts/some-attempt/result', []);
    expect(current()).toEqual(['/attempts']);
});

it('hides what an administrator closed for this person', async () => {
    const client = makeQueryClient();
    client.setQueryData(pulseKey, {
        features: ['SPEAKING_ROOM'],
        announcement: null,
    });
    await open('/practice', [], 'NONE', client);
    expect(links()).toContain('/speaking');
    expect(links()).not.toContain('/mock-exams');
});

it('offers decks to everyone and marks them on every page of a deck', async () => {
    await open('/decks/some-deck/add', []);
    expect(current()).toEqual(['/decks']);
    await open('/review/en-vi', []);
    expect(current()).toEqual(['/review']);
});

const groups = () =>
    [...container.querySelectorAll('nav ul')].map((list) => [
        document.getElementById(list.getAttribute('aria-labelledby') ?? '')
            ?.textContent,
        list.querySelectorAll('a').length,
    ]);
const learner = [
    [undefined, 1],
    ['Luyện thi', 6],
    ['Từ vựng', 3],
    ['Thi đua', 3],
    ['Blog', 1],
];

it('groups the menu and leaves out groups with nothing in them', async () => {
    await open('/practice', []);
    expect(groups()).toEqual(learner);
    await open('/practice', ['content:write', 'content:review', 'user:manage']);
    expect(groups()).toEqual([...learner, ['Soạn đề', 2], ['Quản trị', 4]]);
});

it('folds a group away and keeps it so on the next page', async () => {
    await open('/practice', []);
    const name = () => container.querySelector<HTMLElement>('#menu-words')!;
    await act(async () => name().click());
    expect(name().getAttribute('aria-expanded')).toBe('false');
    await open('/home', []);
    expect(links()).not.toContain('/decks');
    expect(links()).toContain('/progress');
    await act(async () => name().click());
    expect(links()).toContain('/decks');
});

const use = (feature: string, used: number, quota: number, other = {}) => ({
    feature,
    used,
    quota,
    status: 'AVAILABLE',
    resetsAt: '2027-04-10T03:00:00Z',
    ...other,
});
const account = () =>
    container.querySelector<HTMLElement>('[data-sidebar=footer] button')!;
const ring = () => account().querySelector('[data-slot=plan-ring]');

it('shows the uses closest to their limit on the account button', async () => {
    billing.plan = {
        planCode: 'PRO',
        planName: 'Pro',
        features: [
            use('AI_WRITING_GRADING', 14, 35),
            use('AI_SPEAKING_LIVE', 6, 8),
            // Neither has a place on the ring: no words for one, the other is given once.
            use('AI_NOT_NAMED_YET', 4, 4),
            use('AI_SPEAKING_TRIAL', 1, 1, {
                status: 'EXHAUSTED',
                resetsAt: null,
            }),
        ],
    };
    await open('/home', []);
    expect(account().textContent).toContain('Pro');
    expect(ring()!.innerHTML).toContain('stroke-dasharray="25 100"');
    expect(account().getAttribute('aria-label')).toContain(
        'Chấm Viết còn 21/35',
    );
});

it('has no ring before the free uses are claimed', async () => {
    billing.plan = {
        planCode: 'FREE',
        planName: 'Free',
        features: [
            use('AI_WRITING_GRADING', 0, 2, { status: 'CLAIM_REQUIRED' }),
        ],
    };
    await open('/home', []);
    expect(account().textContent).toContain('Miễn phí');
    expect(ring()).toBeNull();
});
