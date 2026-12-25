// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { PlanPage } from '@/features/billing/components/plan-page';
import { apiClient } from '@/lib/api/client';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/lib/api/client', () => ({
    apiClient: { get: vi.fn(), post: vi.fn() },
    authClient: { post: vi.fn() },
}));

const t = messages.billing;
const screen = setup();

const access = (feature: string, used: number, quota: number) => ({
    feature,
    quota,
    used,
    status: 'AVAILABLE',
    resetsAt: '2027-04-10T03:00:00Z',
});
const pro = {
    planCode: 'PRO',
    planName: 'Pro',
    startsAt: '2027-03-10T03:00:00Z',
    endsAt: '2027-04-10T03:00:00Z',
    features: [
        access('AI_NOT_NAMED_YET', 0, 4),
        access('AI_TEST_IMPORT', 2, 5),
        access('AI_WRITING_GRADING', 12, 35),
    ],
};
const free = {
    planCode: 'FREE',
    planName: 'Free',
    startsAt: null,
    endsAt: null,
    features: [
        { ...access('AI_WRITING_GRADING', 0, 2), status: 'CLAIM_REQUIRED' },
    ],
};
const sold = [
    ['PRO_LITE', 'Pro Lite', 79000],
    ['PRO', 'Pro', 99000],
    ['PRO_MAX', 'Pro Max', 129000],
].map(([code, name, priceVnd]) => ({
    code,
    name,
    priceVnd,
    features: [
        { feature: 'AI_NOT_NAMED_YET', quota: 6 },
        { feature: 'AI_WRITING_GRADING', quota: 20 },
    ],
}));
const preview = (lostUses: object[]) => ({
    planCode: 'PRO_MAX',
    planName: 'Pro Max',
    priceVnd: 129000,
    endsAt: '2027-05-08T03:00:00Z',
    daysLeft: 9,
    daysKept: 7,
    lostUses,
});

let answers: Record<string, unknown>;
beforeEach(() => {
    answers = { me: pro, plans: sold, orders: [], preview: preview([]) };
    vi.mocked(apiClient.get).mockImplementation((url) => {
        const key = url.includes('preview')
            ? 'preview'
            : url.match(/me$|plans$|orders/)![0];
        return Promise.resolve({ data: { data: answers[key] } });
    });
    vi.mocked(apiClient.post).mockReset();
});

const show = () => screen.render(<PlanPage />);
const pay = () => button(t.buy.pay) as HTMLButtonElement;
const box = () => document.querySelector<HTMLElement>('[role=checkbox]');

it('offers every plan to a learner on the free one', async () => {
    answers.me = free;
    await show();

    expect(text()).toContain(t.free);
    expect(button(t.claim.claim)).toBeDefined();
    expect(button(t.plans.buy)).toBeDefined();
    expect(text()).not.toContain(t.orders.title);
    expect(document.querySelector('a[href="/purchase-policy"]')).not.toBeNull();
});

it('leaves out a feature it has no words for', async () => {
    await show();

    expect(text()).toContain('còn 23/35');
    expect(text()).toContain('20 lượt chấm Viết');
    expect(text()).toContain('Nhập đề bằng AIcòn 3/5');
    expect(text()).not.toContain('AI_NOT_NAMED_YET');
    expect(text()).not.toContain('còn 4/4');
    expect(text()).not.toContain('features.');
});

it.each([
    ['2027-04-10T03:00:00Z', false],
    ['2027-06-10T03:00:00Z', true],
    [null, true],
])(
    'with an end of %s, names the day uses come back: %s',
    async (endsAt, named) => {
        answers.me = { ...pro, endsAt };
        await show();

        expect(text().includes('Làm mới ngày 10/4/2027')).toBe(named);
    },
);

it('turns off the plans below the running one', async () => {
    await show();

    expect((button(t.plans.lower) as HTMLButtonElement).disabled).toBe(true);
    expect(button(t.plans.renew)).toBeDefined();
    expect(button(t.plans.upgrade)).toBeDefined();
});

it('offers nothing to buy to a lifetime plan', async () => {
    answers.me = { ...pro, planCode: 'PRO_LIFETIME', endsAt: null };
    await show();

    expect(text()).toContain(t.plans.title);
    for (const words of [t.plans.buy, t.plans.renew, t.plans.upgrade])
        expect(button(words)).toBeUndefined();
});

it('asks for a tick before uses are lost', async () => {
    answers.preview = preview([
        { feature: 'AI_WRITING_GRADING', left: 23 },
        { feature: 'AI_NOT_NAMED_YET', left: 4 },
    ]);
    vi.mocked(apiClient.post).mockReturnValue(new Promise(() => {}));
    await show();
    await click(t.plans.upgrade);

    expect(text()).toContain('Bạn sẽ mất 23 lượt chấm Viết chưa dùng.');
    expect(text()).toContain('cộng 7 ngày quy đổi từ 9 ngày Pro còn lại');
    expect(pay().disabled).toBe(true);
    expect(
        document.querySelector('a[href="/purchase-policy"][target=_blank]'),
    ).not.toBeNull();

    await click(box()!);
    expect(pay().disabled).toBe(false);
    await click(pay());
    await click(button(t.buy.paying)!);
    expect(vi.mocked(apiClient.post).mock.calls).toEqual([
        ['/billing/orders', { planCode: 'PRO_MAX' }],
    ]);
});

it.each([
    ['nothing is left', []],
    [
        'only a hidden feature is left',
        [{ feature: 'AI_NOT_NAMED_YET', left: 4 }],
    ],
])('gives no warning when %s', async (_, lost) => {
    answers.preview = preview(lost);
    await show();
    await click(t.plans.upgrade);

    expect(box()).toBeNull();
    expect(text()).not.toContain(t.buy.noCarry);
    expect(pay().disabled).toBe(false);
});

it('lists orders with their number once there are any', async () => {
    answers.orders = [
        {
            id: 'o-1',
            orderCode: 48217730,
            planName: 'Pro',
            amountVnd: 99000,
            status: 'REFUNDED',
            createdAt: '2027-03-10T03:00:00Z',
            refundedAt: '2027-03-12T03:00:00Z',
        },
    ];
    await show();

    expect(text()).toContain('48217730');
    expect(text()).toContain(t.status.REFUNDED);
    expect(text()).toContain('12/3/2027');
});

it('gives the focus back to the plan when the dialog closes', async () => {
    await show();
    const opener = button(t.plans.upgrade)!;
    opener.focus();
    await click(opener);
    await click(t.buy.later);

    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(document.activeElement).toBe(opener);
});

it('orders once for two presses in the same moment', async () => {
    vi.mocked(apiClient.post).mockReturnValue(new Promise(() => {}));
    await show();
    await click(t.plans.upgrade);
    await act(async () => {
        pay().click();
        pay().click();
    });
    await settle();

    expect(apiClient.post).toHaveBeenCalledTimes(1);
});
