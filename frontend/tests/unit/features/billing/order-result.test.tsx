// @vitest-environment jsdom
import { focusManager } from '@tanstack/react-query';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { OrderResult } from '@/features/billing/components/order-result';
import { apiClient } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { notFound } from '../../navigation';
import { button, settle, setup, text } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/lib/api/client', () => ({
    apiClient: { get: vi.fn(), post: vi.fn() },
    authClient: { post: vi.fn() },
}));

const t = messages.billing.order;
const screen = setup();
beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-03-10T03:00:00Z') });
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.post).mockReset();
});
afterEach(() => {
    focusManager.setFocused(undefined);
    vi.useRealTimers();
});

const order = (status: string, changes: object = {}) => ({
    id: 'o-1',
    orderCode: 48217730,
    planCode: 'PRO',
    planName: 'Pro',
    amountVnd: 99000,
    status,
    checkoutUrl: 'https://pay.example/o-1',
    expiresAt: '2027-03-10T03:15:00Z',
    refundedAt: status === 'REFUNDED' ? '2027-03-12T03:00:00Z' : null,
    ...changes,
});
const plan = {
    planCode: 'PRO',
    planName: 'Pro',
    endsAt: '2027-04-10T03:00:00Z',
    features: [
        { feature: 'AI_WRITING_GRADING', quota: 35, used: 0 },
        { feature: 'AI_NOT_NAMED_YET', quota: 4, used: 0 },
    ],
};

function spring(checked: object, later = checked) {
    vi.mocked(apiClient.post).mockResolvedValue({ data: { data: checked } });
    vi.mocked(apiClient.get).mockImplementation((url) =>
        Promise.resolve({
            data: { data: url === '/billing/me' ? plan : later },
        }),
    );
}
const show = async () => {
    await screen.render(<OrderResult id="o-1" />);
    await settle();
};
const wait = (seconds: number) =>
    act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
const reads = () =>
    vi.mocked(apiClient.get).mock.calls.filter(([url]) => url !== '/billing/me')
        .length;

it('asks payOS once, then reads every 3 seconds, later every 15', async () => {
    spring(order('PENDING'));
    await show();
    expect(text()).toContain(t.PENDING);
    expect(button(t.reopen)).toBeDefined();
    expect(reads()).toBe(0);

    await wait(9);
    expect(reads()).toBe(3);
    await wait(120);
    const before = reads();
    await wait(30);
    expect(reads() - before).toBe(2);
    expect(vi.mocked(apiClient.post).mock.calls).toEqual([
        ['/billing/orders/o-1/check'],
    ]);
});

it('rests while the tab is hidden', async () => {
    spring(order('PENDING'));
    await show();
    focusManager.setFocused(false);
    await wait(60);
    expect(reads()).toBe(0);
});

it('stops once the order is paid and shows the new plan', async () => {
    spring(order('PENDING'), order('PAID'));
    await show();
    await wait(4);

    expect(text()).toContain(t.PAID);
    expect(text()).toContain('Gói Pro đến 10/4/2027, đủ 35 lượt chấm Viết.');
    await wait(60);
    expect(reads()).toBe(1);
});

it('reads the order when the check is refused', async () => {
    spring(order('PENDING'));
    vi.mocked(apiClient.post).mockRejectedValue(new ApiError(429, 'X'));
    await show();
    expect(text()).toContain(t.PENDING);
    expect(reads()).toBe(1);
});

it('does not believe the address payOS sends the buyer back to', async () => {
    history.replaceState(null, '', '?status=PAID&cancel=true&code=00');
    spring(order('PENDING'));
    await show();
    expect(text()).toContain(t.PENDING);
    expect(text()).not.toContain(t.PAID);
    expect(text()).not.toContain(t.CANCELLED);
});

it('hides the way back to an expired payment page', async () => {
    spring(order('PENDING', { expiresAt: '2027-03-10T02:00:00Z' }));
    await show();
    expect(button(t.reopen)).toBeUndefined();
});

it.each(['CANCELLED', 'EXPIRED', 'FAILED'] as const)(
    'says what to do when money left anyway: %s',
    async (status) => {
        spring(order(status));
        await show();
        expect(text()).toContain(t[status]);
        expect(text()).toContain('gói vẫn được cấp');
        expect(document.querySelector('a[href^="mailto:"]')).not.toBeNull();
        expect(text()).toContain('48217730');
        expect(button(t.reopen)).toBeUndefined();
    },
);

it('shows when an order was refunded', async () => {
    spring(order('REFUNDED'));
    await show();
    expect(text()).toContain(t.REFUNDED);
    expect(text()).toContain('12/3/2027');
});

it('has no page for an order of somebody else', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gone = () => Promise.reject(new ApiError(404, 'NOT_FOUND'));
    vi.mocked(apiClient.post).mockImplementation(gone);
    vi.mocked(apiClient.get).mockImplementation(gone);
    await show().catch(() => {});
    expect(notFound).toHaveBeenCalled();
    quiet.mockRestore();
});

it('does not describe an older order with the plan of today', async () => {
    spring(order('PAID', { planCode: 'PRO_LITE' }));
    await show();
    await wait(1);
    expect(text()).toContain(t.PAID);
    expect(text()).not.toContain('35 lượt');
});
