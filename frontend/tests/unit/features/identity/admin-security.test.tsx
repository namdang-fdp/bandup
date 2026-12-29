// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AccountActions } from '@/features/identity/components/account-actions';
import { AccountContext } from '@/lib/auth/use-account';
import { apiClient } from '@/lib/api/client';
import { makeQueryClient, sessionKey } from '@/providers/query-client';
import messages from '../../../../messages/vi.json';

const text = messages.identity;
const actions = text.securityActions;
const member = (id: string, status = 'ACTIVE', roles = ['USER']) => ({
    id,
    displayName: id,
    status,
    roles,
    createdAt: '2026-12-01T00:00:00Z',
});
const users = [
    member('me', 'ACTIVE', ['ADMIN']),
    member('boss', 'ACTIVE', ['ADMIN']),
    member('active'),
    member('locked', 'SUSPENDED'),
    member('gone', 'DELETED'),
];

let root: Root;
let container: HTMLElement;
let client: ReturnType<typeof makeQueryClient>;
let sent: { url?: string; data: unknown }[];
let refusal: { status: number; code: string } | null;
const plans = [
    {
        userId: 'active',
        planCode: 'PRO',
        planName: 'Pro',
        endsAt: '2099-04-10T00:00:00Z',
    },
    { userId: 'me', planCode: 'FREE', planName: 'Free', endsAt: null },
];

const wait = () => new Promise((resolve) => setTimeout(resolve, 20));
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
        addListener() {},
        removeListener() {},
    }));
    document.elementFromPoint = () => null;
    Element.prototype.scrollIntoView = () => {};
    document.cookie = 'XSRF-TOKEN=test';
    sent = [];
    refusal = null;
    apiClient.defaults.adapter = async (config) => {
        const response = (status: number, data: object) =>
            ({ config, data, status, statusText: '', headers: {} }) as never;
        if (config.url === '/admin/billing/plans')
            return response(200, {
                data: plans.filter(
                    ({ userId }) => userId === config.params.userIds,
                ),
            });
        if (config.url === '/billing/plans')
            return response(200, { data: [{ code: 'PRO', name: 'Pro' }] });
        if (config.url?.endsWith('/erasure'))
            return response(200, { success: true });
        if (config.method === 'get')
            return response(200, {
                data: users.filter(({ id }) => id === config.params?.ids),
            });
        sent.push({
            url: config.url,
            data: config.data && JSON.parse(config.data),
        });
        if (refusal)
            throw new AxiosError(
                '',
                '',
                config as never,
                null,
                response(refusal.status, { error: { code: refusal.code } }),
            );
        return response(204, {});
    };
    client = makeQueryClient();
    client.setQueryData(sessionKey, { id: 'me' });
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
    await render(['user:manage']);
});
async function render(permissions: string[]) {
    const account = {
        session: { id: 'me', permissions },
        profile: { displayName: 'me' },
    } as unknown as React.ContextType<typeof AccountContext>;
    await act(async () => {
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <QueryClientProvider client={client}>
                    <AccountContext.Provider value={account}>
                        {users.map(({ id }) => (
                            <section key={id} id={id}>
                                <AccountActions userId={id} />
                            </section>
                        ))}
                    </AccountContext.Provider>
                </QueryClientProvider>
            </NextIntlClientProvider>,
        );
    });
    await vi.waitFor(async () => {
        await act(wait);
        expect(trigger('active')).not.toBeNull();
    });
}
afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

const trigger = (user: string) =>
    container.querySelector<HTMLButtonElement>(
        `button[aria-label="${text.actions}: ${user}"]`,
    );
const items = () => [
    ...document.querySelectorAll<HTMLElement>('[role=menuitem]'),
];
async function key(element: Element, name: string) {
    await act(async () => {
        element.dispatchEvent(
            new KeyboardEvent('keydown', { key: name, bubbles: true }),
        );
        await wait();
    });
}
async function menu(user: string) {
    await key(trigger(user)!, 'Enter');
    return items().map((item) => item.textContent);
}
async function choose(user: string, label: string) {
    await menu(user);
    await act(async () => {
        items()
            .find((item) => item.textContent === label)!
            .click();
        await wait();
    });
}
async function type(name: string, value: string) {
    const input = document.querySelector<HTMLInputElement>(
        `[role=dialog] input[name=${name}]`,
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
const submit = () =>
    act(async () => {
        document
            .querySelector<HTMLFormElement>('[role=dialog] form')!
            .requestSubmit();
        await wait();
    });
const dialog = () => document.querySelector('[role=dialog]');

it.each([
    [
        'active',
        [
            text.editRoles,
            actions.LOCK.title,
            actions.REVOKE_SESSIONS.title,
            actions.RESET_TWO_FACTOR.title,
            text.erasure.order,
        ],
    ],
    [
        'locked',
        [
            text.editRoles,
            actions.UNLOCK.title,
            actions.REVOKE_SESSIONS.title,
            actions.RESET_TWO_FACTOR.title,
            text.erasure.order,
        ],
    ],
    ['boss', [text.editRoles]],
    ['gone', [text.editRoles]],
])('offers %s only what the server would accept', async (user, expected) => {
    expect(await menu(user)).toEqual(expected);
});

it('has no menu for your own account', () => {
    expect(trigger('active')).not.toBeNull();
    expect(trigger('me')).toBeNull();
});

it('locks an account as soon as the sixth digit is in', async () => {
    await choose('active', actions.LOCK.title);
    await type('code', '123456');
    expect(sent).toEqual([]);
    expect(dialog()!.textContent).toContain(text.validation.reason);
    await type('code', '');
    await type('reason', ' Shared the account ');
    await type('code', '123456');
    expect(sent).toEqual([
        {
            url: '/admin/users/active/security-actions',
            data: {
                action: 'LOCK',
                reason: 'Shared the account',
                code: '123456',
            },
        },
    ]);
    expect(dialog()).toBeNull();
});

it('resets two-factor only with the email typed in', async () => {
    await choose('active', actions.RESET_TWO_FACTOR.title);
    await type('reason', 'Lost the phone');
    await type('code', '123456');
    expect(sent).toEqual([]);
    expect(dialog()!.textContent).toContain(text.validation.email);
    await type('email', 'demo@example.test');
    await submit();
    expect(sent.map(({ data }) => data)).toEqual([
        {
            action: 'RESET_TWO_FACTOR',
            reason: 'Lost the phone',
            email: 'demo@example.test',
            code: '123456',
        },
    ]);
});

it('stays open with an empty code after a wrong one', async () => {
    refusal = { status: 403, code: 'INVALID_CODE' };
    await choose('active', actions.LOCK.title);
    await type('reason', 'Shared the account');
    await type('code', '123456');
    expect(dialog()!.textContent).toContain(messages.errors.INVALID_CODE);
    expect(
        document.querySelector<HTMLInputElement>('[role=dialog] [name=code]')!
            .value,
    ).toBe('');
    expect(client.getQueryData(sessionKey)).toEqual({ id: 'me' });
});

const billing = messages.adminBilling;
const press = (label: string) =>
    act(async () => {
        [...document.querySelectorAll<HTMLElement>('[role=dialog] button')]
            .find((item) => item.textContent === label)!
            .click();
        await wait();
    });

it('grants and takes plans only with the billing permission', async () => {
    const editPlan = (user: string) =>
        [...container.querySelectorAll(`#${user} button`)].find(
            (item) => item.textContent === billing.editPlan,
        ) as HTMLElement | undefined;
    const open = (user: string) =>
        act(async () => {
            editPlan(user)!.click();
            await wait();
        });
    expect(editPlan('active')).toBeUndefined();
    await render(['user:manage', 'billing:manage']);
    await vi.waitFor(async () => {
        await act(wait);
        // Your own account can have a plan, but not another role.
        expect(editPlan('me')).toBeDefined();
        expect(editPlan('active')).toBeDefined();
    });

    await open('active');
    await press(billing.takeAway);
    expect(sent).toEqual([
        { url: '/admin/billing/users/active/plan', data: undefined },
    ]);
    expect(dialog()).toBeNull();

    await open('active');
    await press(billing.grant);
    expect(sent[1]).toEqual({
        url: '/admin/billing/users/active/plan',
        data: { planCode: 'PRO', endsAt: '2099-04-10T23:59:59+07:00' },
    });

    await open('me');
    expect(dialog()!.textContent).not.toContain(billing.takeAway);
    await press(billing.grant);
    expect(sent[2].data).toEqual({ planCode: 'PRO_LIFETIME' });
});
