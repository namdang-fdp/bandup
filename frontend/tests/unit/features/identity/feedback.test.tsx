// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ErrorScreen } from '@/components/error-screen';
import { SessionGate } from '@/features/identity/components/session-gate';
import { useFarewell } from '@/features/identity/hooks/use-sign-out';
import { apiClient } from '@/lib/api/client';
import { makeQueryClient } from '@/providers/query-client';
import messages from '../../../../messages/vi.json';

const success = vi.hoisted(() => vi.fn());
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: { success } }));

let root: Root;
let container: HTMLElement;
beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    success.mockReset();
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
});
afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});
const render = (node: React.ReactNode, client = makeQueryClient()) =>
    act(async () => {
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <QueryClientProvider client={client}>
                    {node}
                </QueryClientProvider>
            </NextIntlClientProvider>,
        );
        await new Promise((resolve) => setTimeout(resolve, 20));
    });
const Farewell = () => (useFarewell(), null);

it('confirms the sign-out once, on the page that follows it', async () => {
    sessionStorage.setItem('bandup.farewell', 'signedOut');
    await render(<Farewell key="first" />);
    await render(<Farewell key="second" />);
    const { title, text } = messages.identity.toast.signedOut;
    expect(success.mock.calls).toEqual([[title, text]]);
});

it('offers another try when the session cannot be read', async () => {
    let calls = 0;
    const session = { id: 'user-1', permissions: [] };
    apiClient.defaults.adapter = async (config) => {
        const down = calls++ === 0;
        const response = {
            config,
            data: down ? {} : { data: { ...session, displayName: 'Demo' } },
            status: down ? 500 : 200,
            statusText: '',
            headers: {},
        };
        if (down)
            throw Object.assign(new Error(), { isAxiosError: true, response });
        return response as never;
    };
    await render(<SessionGate>inside</SessionGate>);
    const retry = await vi.waitFor(() => {
        const button = [...container.querySelectorAll('button')].find(
            (item) => item.textContent === messages.status.retry,
        );
        expect(button, container.innerHTML).toBeDefined();
        return button!;
    });
    await act(async () => retry.click());
    await vi.waitFor(() => expect(container.textContent).toBe('inside'));
});

it('keeps the page when a later check of the session or the profile fails', async () => {
    let down = false;
    apiClient.defaults.adapter = async (config) => {
        const response = {
            config,
            data: down
                ? {}
                : { data: { id: 'user-1', permissions: [], displayName: 'A' } },
            status: down ? 500 : 200,
            statusText: '',
            headers: {},
        };
        if (down)
            throw Object.assign(new Error(), { isAxiosError: true, response });
        return response as never;
    };
    const client = makeQueryClient();
    await render(<SessionGate>inside</SessionGate>, client);
    await vi.waitFor(() => expect(container.textContent).toBe('inside'));
    down = true;
    await act(async () => {
        await client.refetchQueries();
        await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(client.getQueryState(['session'])!.status).toBe('error');
    expect(client.getQueryState(['profile'])!.status).toBe('error');
    expect(container.textContent).toBe('inside');
});

it('drops what the crashed page had loaded before trying again', async () => {
    const client = makeQueryClient();
    client.setQueryData(['crashed'], 'bad data');
    const retry = vi.fn(() => client.getQueryData(['crashed']));
    await render(<ErrorScreen retry={retry} />, client);
    await act(async () => container.querySelector('button')!.click());
    expect(retry).toHaveReturnedWith(undefined);
});

it('leads back to the page before, and home to the workspace', async () => {
    const back = vi.spyOn(history, 'back').mockImplementation(() => {});
    history.pushState(null, '', '/review/en-vi');
    await render(<ErrorScreen />);
    const [home] = container.querySelectorAll('a[href="/home"]');
    expect(home.textContent).toBe(messages.status.home);
    const button = [...container.querySelectorAll('button')].find(
        ({ textContent }) => textContent === messages.status.back,
    );
    await act(async () => button!.click());
    expect(back).toHaveBeenCalledOnce();
    back.mockRestore();
});
