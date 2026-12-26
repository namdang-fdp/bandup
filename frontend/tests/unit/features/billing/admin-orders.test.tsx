// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { NextIntlClientProvider } from 'next-intl';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AdminOrders } from '@/features/billing/components/admin-orders';
import { apiClient } from '@/lib/api/client';
import { AccountContext } from '@/lib/auth/use-account';
import { makeQueryClient } from '@/providers/query-client';
import messages from '../../../../messages/vi.json';

const address = vi.hoisted(() => ({ query: '' }));
vi.mock('next/navigation', () => ({
    usePathname: () => '/admin/orders',
    useRouter: () => ({ replace: () => {} }),
    useSearchParams: () => new URLSearchParams(address.query),
}));

const text = messages.adminBilling;
const order = (id: string, orderCode: number, status: string) => ({
    id,
    userId: `user-${id}`,
    orderCode,
    planCode: 'PRO',
    planName: 'Pro',
    amountVnd: 99000,
    status,
    createdAt: '2026-12-01T00:00:00Z',
    paidAt: null,
    refundedAt: null,
});

let root: Root;
let container: HTMLElement;
let asked: { url?: string; params: unknown }[];
let sent: string[];
let check: object;
let refusal: string | null;

const wait = () => new Promise((resolve) => setTimeout(resolve, 20));
beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => ({
        matches: false,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
    }));
    document.cookie = 'XSRF-TOKEN=test';
    address.query = '';
    asked = [];
    sent = [];
    refusal = null;
    check = { daysSincePaid: 2, usesSincePaid: 0, withinPolicy: true };
    apiClient.defaults.adapter = async (config) => {
        const response = (status: number, data: object) =>
            ({ config, data, status, statusText: '', headers: {} }) as never;
        const url = config.url!;
        if (config.method !== 'get') {
            sent.push(`${config.method} ${url}`);
            if (refusal)
                throw new AxiosError(
                    '',
                    '',
                    config as never,
                    null,
                    response(409, { error: { code: refusal } }),
                );
            return response(200, { data: {} });
        }
        asked.push({ url, params: config.params });
        if (url.endsWith('/refund-check'))
            return response(200, { data: check });
        if (url === '/admin/users')
            return response(200, {
                data: [{ id: 'user-paid', displayName: 'Minh' }],
            });
        return response(200, {
            data: [
                order('paid', 48217730, 'PAID'),
                order('open', 7, 'PENDING'),
            ],
            meta: { page: 0, size: 20, total: 2 },
        });
    };
    container = document.body.appendChild(document.createElement('div'));
    root = createRoot(container);
});
afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
});

async function open(query = '') {
    address.query = query;
    const account = {
        session: { id: 'me', permissions: ['user:manage', 'billing:manage'] },
        profile: { displayName: 'me' },
    } as unknown as React.ContextType<typeof AccountContext>;
    await act(async () => {
        root.render(
            <NextIntlClientProvider locale="vi" messages={messages}>
                <QueryClientProvider client={makeQueryClient()}>
                    <AccountContext.Provider value={account}>
                        <SidebarProvider>
                            <AdminOrders />
                        </SidebarProvider>
                    </AccountContext.Provider>
                </QueryClientProvider>
            </NextIntlClientProvider>,
        );
    });
    await vi.waitFor(async () => {
        await act(wait);
        expect(container.textContent).toContain('Minh');
    });
}
const button = (label: string) =>
    [...document.querySelectorAll('button')].find(
        (item) =>
            item.textContent === label ||
            item.getAttribute('aria-label') === label,
    );
const press = (label: string) =>
    act(async () => {
        button(label)!.click();
        await wait();
    });
const dialog = () => document.querySelector('[role=dialog]');
const shows = (part: string) =>
    vi.waitFor(async () => {
        await act(wait);
        expect(dialog()!.textContent).toContain(part);
    });

it('names the buyers and refunds only paid orders', async () => {
    await open();
    expect(container.textContent).toContain(text.unknownBuyer);
    expect(button(`${text.refund}: 48217730`)).toBeDefined();
    expect(button(`${text.refund}: 7`)).toBeUndefined();
});

it('reads the filters from the address', async () => {
    await open('status=PAID&title=7409%20701180443087&page=2');
    expect(asked[0]).toEqual({
        url: '/admin/billing/orders',
        params: {
            status: 'PAID',
            orderCode: 7409701180443087,
            page: 1,
            size: 20,
        },
    });
});

it('records a refund after showing what the policy says', async () => {
    await open();
    await press(`${text.refund}: 48217730`);
    expect(dialog()!.textContent).toContain(text.sendsNoMoney);
    await shows(text.withinPolicy);
    expect(sent).toEqual([]);
    await press(text.recordRefund);
    expect(sent).toEqual(['post /admin/billing/orders/paid/refund']);
    expect(dialog()).toBeNull();
});

it('still records a refund outside the policy, and stays open when refused', async () => {
    check = { daysSincePaid: 9, usesSincePaid: 3, withinPolicy: false };
    refusal = 'ORDER_NOT_PAID';
    await open();
    await press(`${text.refund}: 48217730`);
    await shows(text.outsidePolicy);
    await press(text.recordRefund);
    expect(sent).toHaveLength(1);
    expect(dialog()!.textContent).toContain(messages.errors.ORDER_NOT_PAID);
});
