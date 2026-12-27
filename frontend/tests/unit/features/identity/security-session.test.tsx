// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SidebarProvider } from '@/components/ui/sidebar';
import { Security } from '@/features/identity/components/security';
import { authClient } from '@/lib/api/client';
import { AccountContext } from '@/lib/auth/use-account';
import { makeQueryClient, sessionKey } from '@/providers/query-client';
import messages from '../../../../messages/vi.json';

vi.mock('next/navigation', () => ({
    usePathname: () => '/account/security',
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

const text = messages.identity;
let root: Root;
let container: HTMLElement;
let client: ReturnType<typeof makeQueryClient>;
let twoFactor: boolean;

const wait = () => new Promise((resolve) => setTimeout(resolve, 20));
async function press(label: string) {
    const button = [...document.querySelectorAll('button')].find(
        (b) =>
            (b.getAttribute('aria-label') ?? b.textContent) === label ||
            b.textContent === label,
    );
    expect(button, label).toBeDefined();
    await act(async () => {
        button!.click();
        await wait();
    });
}
async function type(value: string) {
    const input = document.querySelector<HTMLInputElement>(
        '[role=dialog] input',
    )!;
    await act(async () => {
        Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value',
        )!.set!.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await wait();
    });
}
const stale = () => client.getQueryState(sessionKey)!.isInvalidated;

beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    vi.stubGlobal('matchMedia', () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
    }));
    document.elementFromPoint = () => null;
    authClient.defaults.adapter = async (config) => {
        const data = {
            '/manage/list': {
                email: 'demo@example.test',
                providers: ['google'],
                twoFactor,
                sessions: [],
            },
            '/manage/enroll': {
                uri: 'otpauth://totp/BandUp:demo?secret=ABCDEFGH',
            },
            '/manage/enable': { backupCodes: ['one', 'two'] },
            '/manage/disable': {},
        }[config.url!];
        return {
            config,
            data,
            status: 200,
            statusText: '',
            headers: {},
        } as never;
    };
    client = makeQueryClient();
    client.setQueryData(sessionKey, {});
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
});
afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

async function render() {
    const account = { session: { id: 'me' }, profile: {} } as never;
    await act(async () => {
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <QueryClientProvider client={client}>
                    <AccountContext.Provider value={account}>
                        <SidebarProvider>
                            <Security providers={['google']} />
                        </SidebarProvider>
                    </AccountContext.Provider>
                </QueryClientProvider>
            </NextIntlClientProvider>,
        );
        await wait();
    });
    // The overview arrives in a later turn.
    await act(wait);
}

it('reads the session again once two-factor is on', async () => {
    twoFactor = false;
    await render();
    await press(text.enableTwoFactor);
    await press(text.continue);
    expect(stale()).toBe(false);
    await type('123456');
    expect(stale()).toBe(true);
});

it('reads the session again once two-factor is off', async () => {
    twoFactor = true;
    await render();
    await press(text.disableTwoFactor);
    await type('123456');
    await act(async () => {
        document
            .querySelector('[role=dialog] form')!
            .dispatchEvent(
                new Event('submit', { bubbles: true, cancelable: true }),
            );
        await wait();
    });
    expect(stale()).toBe(true);
});
