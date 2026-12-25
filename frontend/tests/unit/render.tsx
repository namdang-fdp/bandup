import { QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, vi } from 'vitest';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AccountContext } from '@/lib/auth/use-account';
import { makeQueryClient } from '@/providers/query-client';
import messages from '../../messages/vi.json';

/** Mounts screens in jsdom, with everything the workspace gives them. */
export function setup() {
    let root: Root;
    let container: HTMLElement;
    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
        vi.stubGlobal('matchMedia', () => ({
            matches: false,
            addEventListener() {},
            removeEventListener() {},
            addListener() {},
            removeListener() {},
        }));
        vi.stubGlobal(
            'ResizeObserver',
            class {
                observe() {}
                unobserve() {}
                disconnect() {}
            },
        );
        Element.prototype.scrollIntoView = () => {};
        Element.prototype.hasPointerCapture = () => false;
        container = document.body.appendChild(document.createElement('div'));
        root = createRoot(container);
    });
    afterEach(async () => {
        await act(async () => root.unmount());
        container.remove();
        history.replaceState(null, '', '/');
    });
    return {
        async render(
            screen: ReactNode,
            {
                id = 'author-1',
                permissions = ['content:write'],
                profile = {},
            }: { id?: string; permissions?: string[]; profile?: object } = {},
        ) {
            const client = makeQueryClient();
            client.setDefaultOptions({ queries: { retry: false } });
            const account = {
                session: { id, permissions },
                profile: { displayName: 'An', ...profile },
            } as unknown as React.ContextType<typeof AccountContext>;
            await act(async () =>
                root.render(
                    <NextIntlClientProvider locale="vi" messages={messages}>
                        <QueryClientProvider client={client}>
                            <AccountContext.Provider value={account}>
                                <SidebarProvider>{screen}</SidebarProvider>
                            </AccountContext.Provider>
                        </QueryClientProvider>
                    </NextIntlClientProvider>,
                ),
            );
            await settle();
            return client;
        },
    };
}

/** Lets promises, the zero-delay timers of TanStack Query and their renders finish. */
export const settle = () =>
    act(async () => {
        for (let i = 0; i < 5; i++)
            if (vi.isFakeTimers()) await vi.advanceTimersByTimeAsync(0);
            else await new Promise((done) => setTimeout(done));
    });

/** The one with exactly this name, else the first that contains it. */
export function button(name: string) {
    const all = [
        ...document.querySelectorAll<HTMLButtonElement>(
            'button, a, [role=menuitem], [role=tab], [role=radio]',
        ),
    ].map((element) => ({
        element,
        label: element.getAttribute('aria-label') ?? element.textContent ?? '',
    }));
    return (
        all.find(({ label }) => label.trim() === name) ??
        all.find(({ label }) => label.includes(name))
    )?.element;
}

export async function click(target: string | HTMLElement) {
    const element = typeof target === 'string' ? button(target) : target;
    if (!element) throw new Error(`Nothing to click: ${target}`);
    await act(async () => {
        // Radix menus and tabs react to the pointer, everything else to the click.
        for (const type of ['pointerdown', 'mousedown', 'pointerup'])
            element.dispatchEvent(
                new MouseEvent(type, { bubbles: true, cancelable: true }),
            );
        element.click();
    });
    await settle();
}

export async function write(
    element: HTMLInputElement | HTMLTextAreaElement,
    value: string,
) {
    const prototype =
        element instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;
    await act(async () => {
        Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(
            element,
            value,
        );
        element.dispatchEvent(new Event('input', { bubbles: true }));
    });
}

export async function attach(input: HTMLInputElement, ...files: File[]) {
    Object.defineProperty(input, 'files', {
        configurable: true,
        value: files,
    });
    await act(async () =>
        input.dispatchEvent(new Event('change', { bubbles: true })),
    );
    await settle();
}

export const text = () => document.body.textContent ?? '';
