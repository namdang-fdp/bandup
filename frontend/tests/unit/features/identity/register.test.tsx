// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RegisterForm } from '@/features/identity/components/register-form';
import { authClient, apiClient } from '@/lib/api/client';
import { makeQueryClient } from '@/providers/query-client';
import messages from '../../../../messages/vi.json';

const router = vi.hoisted(() => ({ replace: vi.fn(), refresh: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));

let root: Root;
let container: HTMLElement;
let sent: { url?: string; data: unknown }[];

beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    sent = [];
    const answer = (data: object) => async (config: object) =>
        ({ config, data, status: 200, statusText: '', headers: {} }) as never;
    authClient.defaults.adapter = async (config) => {
        sent.push({ url: config.url, data: JSON.parse(config.data) });
        return answer({})(config);
    };
    apiClient.defaults.adapter = answer({ data: null });
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
    await act(async () =>
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <QueryClientProvider client={makeQueryClient()}>
                    <RegisterForm providers={['github']} />
                </QueryClientProvider>
            </NextIntlClientProvider>,
        ),
    );
});
afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

async function type(name: string, value: string) {
    const input = container.querySelector<HTMLInputElement>(
        `input[name=${name}]`,
    )!;
    await act(async () => {
        Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            'value',
        )!.set!.call(input, value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
}
const submit = () =>
    act(async () => {
        container.querySelector('form')!.requestSubmit();
        await new Promise((resolve) => setTimeout(resolve, 20));
    });
const met = () =>
    [...container.querySelectorAll('li')].filter((rule) =>
        rule.textContent?.endsWith(messages.identity.passwordRules.met),
    ).length;

it('ticks the password rules as they are met', async () => {
    expect(met()).toBe(0);
    await type('password', 'short');
    expect(met()).toBe(1);
    await type('password', 'password123');
    expect(met()).toBe(1);
    await type('password', 'correct horse');
    expect(met()).toBe(2);
});

it('sends nothing until every field is valid', async () => {
    await submit();
    expect(sent).toEqual([]);
    expect(container.textContent).toContain(messages.identity.validation.email);
    expect(container.textContent).toContain(messages.identity.validation.name);
});

it('goes on to the inbox without asking for the email again', async () => {
    await type('name', ' Demo ');
    await type('email', 'demo@gmail.com');
    await type('password', 'correct horse');
    await submit();
    expect(sent).toEqual([
        {
            url: '/sign-up/email',
            data: {
                name: 'Demo',
                email: 'demo@gmail.com',
                password: 'correct horse',
            },
        },
    ]);
    expect(container.querySelector('input')).toBeNull();
    expect(container.textContent).toContain('demo@gmail.com');
    expect(
        container.querySelector('a[href="https://mail.google.com"]'),
    ).not.toBeNull();
    expect(location.href).not.toContain('demo');
});
