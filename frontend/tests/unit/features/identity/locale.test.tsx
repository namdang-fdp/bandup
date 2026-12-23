// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LocaleSwitcher } from '@/features/identity/components/locale-switcher';
import { LocaleSync } from '@/features/identity/components/locale-sync';
import { readLocaleCookie, writeLocaleCookie } from '@/i18n/locale';
import { apiClient } from '@/lib/api/client';
import { makeQueryClient } from '@/providers/query-client';
import messages from '../../../../messages/vi.json';

const refresh = vi.hoisted(() => vi.fn());
const toastError = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/components/ui/goey-toaster', () => ({
    gooeyToast: { error: toastError },
}));
const router = { refresh };

/** What Spring holds, and how it answers the next writes. */
let uiLocale: string | null;
let writes: string[];
let answerWrite: (value: string) => Promise<number> | number;
let root: Root;
let container: HTMLElement;

async function adapter(config: InternalAxiosRequestConfig) {
    let status = 200;
    if (config.method === 'put') {
        const value = JSON.parse(config.data).uiLocale;
        writes.push(value);
        status = await answerWrite(value);
        if (status === 200) uiLocale = value;
    }
    const response = {
        config,
        data: { success: status === 200, data: { uiLocale } },
        headers: {},
        status,
        statusText: '',
    };
    if (status !== 200) {
        throw new AxiosError('x', undefined, config, null, response);
    }
    return response;
}

const settle = () =>
    act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

/** The page in Vietnamese; the server renders another language only after refresh(). */
async function open(signedIn: boolean) {
    await act(async () => {
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <QueryClientProvider client={makeQueryClient()}>
                    {signedIn && <LocaleSync />}
                    <LocaleSwitcher signedIn={signedIn} />
                </QueryClientProvider>
            </NextIntlClientProvider>,
        );
    });
    await settle();
}

const trigger = () => container.querySelector('button')!;
const shown = () => trigger().getAttribute('aria-label');

async function choose(...values: string[]) {
    for (const value of values) {
        await act(async () => {
            trigger().dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
            );
        });
        await act(async () => {
            document
                .querySelector<HTMLElement>(
                    `[role=menuitemradio][lang=${value}]`,
                )!
                .click();
        });
    }
    await settle();
}

beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    // Radix measures its menus.
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    Element.prototype.scrollIntoView ??= () => {};
    document.cookie = 'XSRF-TOKEN=t; path=/';
    writeLocaleCookie(null);
    refresh.mockReset();
    toastError.mockReset();
    uiLocale = null;
    writes = [];
    answerWrite = () => 200;
    apiClient.defaults.adapter = adapter;
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
});
afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

it('changes only the cookie for a guest', async () => {
    await open(false);
    await choose('en');
    expect(readLocaleCookie()).toBe('en');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(writes).toEqual([]);
});

it('saves to the profile first when signed in', async () => {
    uiLocale = 'vi';
    let finish: (status: number) => void = () => {};
    answerWrite = () => new Promise((resolve) => (finish = resolve));
    await open(true);
    await choose('en');
    expect(writes).toEqual(['en']);
    expect(readLocaleCookie()).toBeNull();
    finish(200);
    await settle();
    expect(readLocaleCookie()).toBe('en');
    expect(refresh).toHaveBeenCalledTimes(1);
});

it.each([true, false])(
    'shows the choice until the page follows (signed in: %s)',
    async (signedIn) => {
        uiLocale = 'vi';
        await open(signedIn);
        await choose('en');
        expect(refresh).toHaveBeenCalled();
        expect(shown()).toContain('English');
    },
);

it('keeps the language and says why when saving fails', async () => {
    uiLocale = 'vi';
    answerWrite = () => 503;
    await open(true);
    await choose('en');
    expect(readLocaleCookie()).toBeNull();
    expect(refresh).not.toHaveBeenCalled();
    expect(toastError).toHaveBeenCalledWith(
        messages.status.errorTitle,
        messages.errors.SERVICE_UNAVAILABLE,
    );
    expect(shown()).toContain('Tiếng Việt');
});

it('treats an expired session as a guest', async () => {
    uiLocale = 'vi';
    answerWrite = () => 401;
    await open(true);
    await choose('en');
    expect(readLocaleCookie()).toBe('en');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(toastError).not.toHaveBeenCalled();
});

it('follows the profile when the cookie differs', async () => {
    writeLocaleCookie('vi');
    uiLocale = 'en';
    await open(true);
    expect(readLocaleCookie()).toBe('en');
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(writes).toEqual([]);
});

it('refreshes only once when the browser blocks cookies', async () => {
    const write = vi
        .spyOn(document, 'cookie', 'set')
        .mockImplementation(() => {});
    uiLocale = 'en';
    await open(true);
    await settle();
    expect(refresh).toHaveBeenCalledTimes(1);
    write.mockRestore();
});

it('saves a choice made before signing in', async () => {
    writeLocaleCookie('vi');
    await open(true);
    expect(writes).toEqual(['vi']);
    expect(refresh).not.toHaveBeenCalled();
});

it('does not save a language nobody chose', async () => {
    await open(true);
    expect(writes).toEqual([]);
    expect(readLocaleCookie()).toBeNull();
});

it('lets the last choice win when writes overlap', async () => {
    uiLocale = 'vi';
    answerWrite = (value) =>
        new Promise((resolve) =>
            setTimeout(() => resolve(200), value === 'en' ? 10 : 0),
        );
    await open(true);
    await choose('en', 'vi');
    await settle();
    expect(writes).toEqual(['en', 'vi']);
    expect(uiLocale).toBe('vi');
});
