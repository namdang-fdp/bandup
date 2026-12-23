// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LoginForm } from '@/features/identity/components/login-form';
import { TwoFactorSetup } from '@/features/identity/components/two-factor-setup';
import { apiClient, authClient } from '@/lib/api/client';
import { makeQueryClient } from '@/providers/query-client';
import messages from '../../../../messages/vi.json';

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({
    useRouter: () => router,
    useSearchParams: () => new URLSearchParams(),
}));

const text = messages.identity;
let root: Root;
let container: HTMLElement;
let sent: { url?: string; data: unknown }[];

function answer(replies: Record<string, { status?: number; data: object }>) {
    authClient.defaults.adapter = async (config) => {
        sent.push({ url: config.url, data: JSON.parse(config.data) });
        const { status = 200, data } = replies[config.url!];
        const response = {
            config,
            data,
            status,
            statusText: '',
            headers: {},
        } as never;
        if (status >= 400)
            throw new AxiosError('', '', config as never, null, response);
        return response;
    };
}
const wait = () => new Promise((resolve) => setTimeout(resolve, 20));
const render = (page: React.ReactNode) =>
    act(async () =>
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <QueryClientProvider client={makeQueryClient()}>
                    {page}
                </QueryClientProvider>
            </NextIntlClientProvider>,
        ),
    );
async function press(label: string) {
    const button = [...document.querySelectorAll('button')].find(
        (b) => b.textContent === label,
    );
    expect(button, label).toBeDefined();
    await act(async () => {
        button!.click();
        await wait();
    });
}
async function type(selector: string, value: string) {
    const input = document.querySelector<HTMLInputElement>(selector)!;
    await act(async () => {
        Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value',
        )!.set!.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await wait();
    });
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    document.elementFromPoint = () => null;
    router.replace.mockClear();
    sent = [];
    apiClient.defaults.adapter = async (config) =>
        ({
            config,
            data: { data: null },
            status: 200,
            statusText: '',
            headers: {},
        }) as never;
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
});
afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

it('sets up a new factor without a password and opens the account', async () => {
    answer({
        '/manage/enroll': {
            data: { uri: 'otpauth://totp/BandUp:demo?secret=ABCDEFGH' },
        },
        '/manage/enable': { data: { backupCodes: ['one', 'two'] } },
    });
    await render(<TwoFactorSetup />);
    await press(text.setUpNow);
    expect(document.querySelector('input[type=password]')).toBeNull();
    await press(text.continue);
    // The sixth digit sends the code by itself.
    await type('[role=dialog] input', '123456');
    expect(sent.map(({ url }) => url)).toEqual([
        '/manage/enroll',
        '/manage/enable',
    ]);
    expect(sent[1].data).toEqual({ code: '123456' });
    expect(document.body.textContent).toContain('one');
    expect(router.replace).not.toHaveBeenCalled();
    // Two-factor is on by now, so closing the codes must not strand anyone here.
    const close = document.querySelector<HTMLButtonElement>(
        `[role=dialog] button[aria-label="${text.close}"]`,
    );
    await act(async () => (close ?? findClose()).click());
    expect(router.replace).toHaveBeenCalledWith('/account');
});
const findClose = () =>
    [...document.querySelectorAll<HTMLButtonElement>('[role=dialog] button')]
        .filter((b) => b.textContent === text.close)
        .at(-1)!;

it('invites to sign in again once the sign-in is too old', async () => {
    answer({ '/manage/enroll': { status: 401, data: {} } });
    await render(<TwoFactorSetup />);
    await press(text.setUpNow);
    await press(text.continue);
    expect(document.querySelector('[role=dialog]')!.textContent).toContain(
        text.setUpExpired,
    );
    expect(container.querySelector('a[href="/auth/login"]')).not.toBeNull();
});

it('goes from sign-in to the setup page when a factor was reset', async () => {
    answer({
        '/sign-in/email': {
            data: { success: true, twoFactorSetupRequired: true },
        },
    });
    await render(<LoginForm providers={[]} />);
    await type('input[name=email]', 'demo@example.test');
    await type('input[name=password]', 'correct horse');
    await act(async () => {
        container.querySelector('form')!.requestSubmit();
        await wait();
    });
    expect(router.replace.mock.calls).toEqual([['/auth/2fa/setup']]);
});
