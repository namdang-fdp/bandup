// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/intake/api/packages';
import { PackageBar } from '@/features/intake/components/package-bar';
import { PackageQueue } from '@/features/intake/components/package-queue';
import { PackageReview } from '@/features/intake/components/package-review';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text, write } from '../../render';
import { finding, review, waiting } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/intake/api/packages');

const t = messages.intake.review;
const screen = setup();
const reviewer = { id: 'reviewer-1', permissions: ['content:review'] };
const get = vi.mocked(api.getReviewPackage);
const open = () => screen.render(<PackageReview id="p-1" />, reviewer);
const action = (
    changes: Partial<api.PackageAction> = {},
): api.PackageAction => ({
    id: 'a-1',
    kind: 'PUBLISH',
    status: 'RUNNING',
    total: 2,
    results: [],
    note: null,
    createdAt: '2026-12-26T04:00:00Z',
    ...changes,
});
const press = async (key: string, on: Element = document.body) => {
    await act(
        async () =>
            void on.dispatchEvent(
                new KeyboardEvent('keydown', {
                    key,
                    bubbles: true,
                    cancelable: true,
                }),
            ),
    );
    await settle();
};
const dialog = () => document.querySelector('[role=alertdialog]');
const confirm = (name: string) =>
    click(
        [...dialog()!.querySelectorAll('button')].find(
            (one) => one.textContent === name,
        )!,
    );

beforeEach(() => {
    vi.resetAllMocks();
    history.replaceState(null, '', '/admin/intake/p-1');
});
afterEach(() => void vi.useRealTimers());

it('lists packages with what is left to do', async () => {
    vi.mocked(api.listReviewPackages).mockResolvedValue({
        data: [
            {
                id: 'p-1',
                type: 'TEST',
                title: 'Sách X',
                source: { kind: 'BOOK', name: 'Sách gốc', url: null },
                senderName: 'An',
                createdAt: '2026-12-26T03:00:00Z',
                total: 40,
                pending: 0,
                passed: 31,
                needsReview: 7,
                rejected: 2,
                published: 0,
            },
        ],
        meta: { total: 1 },
    });
    await screen.render(<PackageQueue />, reviewer);
    expect(button('Sách X')!.getAttribute('href')).toBe('/admin/intake/p-1');
    expect(text()).toContain('31 đạt');
    expect(text()).toContain('7 cần xem');
    expect(text()).toContain('Sách gốc');
});

it('shows where the package comes from', async () => {
    get.mockResolvedValue(
        review([waiting(1)], {
            source: {
                kind: 'CRAWLED',
                name: '<b>Trang Y</b>',
                url: 'https://y.test/de',
            },
        }),
    );
    await open();
    expect(text()).toContain(messages.content.source.CRAWLED);
    expect(text()).toContain('<b>Trang Y</b>');
    expect(text()).toContain('pipeline');
    const link = document.querySelector('a[href="https://y.test/de"]')!;
    expect(link.getAttribute('rel')).toContain('noreferrer');
});

it('keeps publishing locked until every sample was read', async () => {
    const sample = waiting(1, { sample: true });
    get.mockResolvedValue(
        review([waiting(2), sample], { samples: { needed: 1, read: 0 } }),
    );
    await open();
    expect(button('Đăng 2 mục đạt')).toHaveProperty('disabled', true);
    await press('p');
    expect(dialog()).toBeNull();
    // The next thing to read is the sample.
    expect(button(t.nextSample)!.getAttribute('href')).toBe(
        '/admin/tests/test-1?package=p-1&item=i-1',
    );
    get.mockResolvedValue(
        review([waiting(2), { ...sample, read: true }], {
            samples: { needed: 1, read: 1 },
        }),
    );
    await screen.render(<PackageReview key="again" id="p-1" />, reviewer);
    expect(button('Đăng 2 mục đạt')).toHaveProperty('disabled', false);
});

it('asks first, then publishes only what passed', async () => {
    get.mockResolvedValue(
        review([
            waiting(1),
            waiting(2, {
                group: 'NEEDS_REVIEW',
                findings: [
                    finding({ code: 'DUPLICATE', text: '18/40 · Đề Y' }),
                ],
            }),
            waiting(3, { revision: null }),
        ]),
    );
    vi.mocked(api.publishItems).mockResolvedValue(action());
    await open();
    expect(text()).toContain('18/40 · Đề Y');
    await click('Đăng 1 mục đạt');
    expect(api.publishItems).not.toHaveBeenCalled();
    await confirm(t.ask.PUBLISH.confirm);
    expect(api.publishItems).toHaveBeenCalledWith('p-1', [
        { id: 'i-1', revision: 's-1' },
    ]);
    expect(dialog()).toBeNull();
});

it('says why an item was left behind', async () => {
    get.mockResolvedValue(
        review([waiting(1, { revision: null }), waiting(2)], {
            action: action({
                status: 'COMPLETED',
                results: [
                    { itemId: 'i-1', done: true, reason: null, text: null },
                    {
                        itemId: 'i-2',
                        done: false,
                        reason: 'CHANGED',
                        text: null,
                    },
                ],
            }),
        }),
    );
    await open();
    expect(text()).toContain('Đã đăng 1/2 mục');
    expect(document.querySelector('[data-left]')!.textContent).toContain(
        'Đề số 2',
    );
    expect(text()).toContain(messages.intake.reason.CHANGED);
});

it('follows an action until it ends', async () => {
    vi.useFakeTimers();
    get.mockResolvedValue(
        review([waiting(1), waiting(2)], { action: action() }),
    );
    await open();
    expect(text()).toContain('Đang đăng 0/2 mục');
    expect(button('Đăng 2 mục đạt')).toHaveProperty('disabled', true);
    get.mockResolvedValue(review([], { action: action({ status: 'FAILED' }) }));
    await act(async () => void (await vi.advanceTimersByTimeAsync(3000)));
    await settle();
    expect(text()).toContain(t.stopped);
    const calls = get.mock.calls.length;
    await act(async () => void (await vi.advanceTimersByTimeAsync(10_000)));
    expect(get).toHaveBeenCalledTimes(calls);
});

it('shows the price before AI starts', async () => {
    get.mockResolvedValue(review([waiting(1), waiting(2, { solved: true })]));
    vi.mocked(api.getSolveCost).mockResolvedValue({
        expected: 0.31,
        most: 0.8,
        left: 1,
    });
    vi.mocked(api.solveItems).mockResolvedValue(action({ kind: 'SOLVE' }));
    await open();
    // The other one is solved already.
    await click('AI giải lại 1 mục đạt');
    expect(api.getSolveCost).toHaveBeenCalledWith('p-1', [
        { id: 'i-1', revision: 's-1' },
    ]);
    expect(dialog()!.textContent).toContain('0,31');
    expect(dialog()!.textContent).toContain('0,80');
    expect(api.solveItems).not.toHaveBeenCalled();
    await confirm(t.ask.SOLVE.confirm);
    expect(api.solveItems).toHaveBeenCalledTimes(1);
});

it('does not start AI without a price', async () => {
    get.mockResolvedValue(review([waiting(1)]));
    vi.mocked(api.getSolveCost).mockRejectedValue(
        new ApiError(503, 'AI_WORK_UNAVAILABLE'),
    );
    await open();
    await click('AI giải lại 1 mục đạt');
    expect(dialog()!.textContent).toContain(
        messages.errors.AI_WORK_UNAVAILABLE,
    );
    await confirm(t.ask.SOLVE.confirm);
    expect(api.solveItems).not.toHaveBeenCalled();
});

it('returns the chosen items with one reason', async () => {
    get.mockResolvedValue(review([waiting(1), waiting(2), waiting(3)]));
    vi.mocked(api.returnItems).mockResolvedValue(action({ kind: 'RETURN' }));
    await open();
    await press('r');
    expect(dialog()).toBeNull();
    for (const name of ['Chọn Đề số 1', 'Chọn Đề số 3'])
        await click(
            document.querySelector<HTMLElement>(`[aria-label="${name}"]`)!,
        );
    await press('r');
    await confirm(t.ask.RETURN.confirm);
    expect(api.returnItems).not.toHaveBeenCalled();
    expect(text()).toContain(t.noteRequired);
    const note = dialog()!.querySelector('textarea')!;
    await write(note, 'Thiếu nguồn');
    await confirm(t.ask.RETURN.confirm);
    expect(api.returnItems).toHaveBeenCalledWith(
        'p-1',
        [
            { id: 'i-1', revision: 's-1' },
            { id: 'i-3', revision: 's-3' },
        ],
        'Thiếu nguồn',
    );
});

it('selects and clears a whole group at once', async () => {
    get.mockResolvedValue(
        review([waiting(1), waiting(2), waiting(3, { group: 'NEEDS_REVIEW' })]),
    );
    await open();
    await click(t.selectAll);
    expect(button('Trả về 2 mục đã chọn')).toHaveProperty('disabled', false);
    await click(t.selectNone);
    expect(button('Trả về 0 mục đã chọn')).toHaveProperty('disabled', true);
});

it('takes a whole package down only after a reason', async () => {
    get.mockResolvedValue(
        review([
            waiting(1, {
                revision: null,
                content: {
                    contentId: 'test-1',
                    title: 'Đề số 1',
                    state: 'PUBLISHED',
                    newVersion: { contentId: 'test-9', state: 'IN_REVIEW' },
                },
            }),
        ]),
    );
    vi.mocked(api.retractPackage).mockResolvedValue(
        action({ kind: 'RETRACT' }),
    );
    await open();
    expect(
        document.querySelector('a[href="/admin/tests/test-9"]')!.textContent,
    ).toBe(messages.intake.newVersion);
    await click('Gỡ 1 mục đã đăng');
    await write(dialog()!.querySelector('textarea')!, 'Bản quyền');
    await confirm(t.ask.RETRACT.confirm);
    expect(api.retractPackage).toHaveBeenCalledWith('p-1', 'Bản quyền');
});

it('leaves an own package to somebody else', async () => {
    get.mockResolvedValue(
        review([waiting(1)], { own: true, mayPublish: false }),
    );
    await open();
    expect(text()).toContain(messages.errors.OWN_PACKAGE);
    expect(button('Đăng 1 mục đạt')).toBeUndefined();
    expect(document.querySelector('[role=checkbox]')).toBeNull();
});

it('shows on a test what the machine noticed, and goes on with J', async () => {
    get.mockResolvedValue(
        review([
            waiting(1, { sample: true, read: true }),
            waiting(2, {
                group: 'NEEDS_REVIEW',
                findings: [finding({ code: 'SOLVED_DIFFERENTLY', text: 'B' })],
            }),
            waiting(3, { group: 'NEEDS_REVIEW', edited: true }),
        ]),
    );
    history.replaceState(null, '', '/admin/tests/test-2');
    await screen.render(<PackageBar packageId="p-1" itemId="i-2" />, reviewer);
    expect(text()).toContain('Giải lại ra đáp án khác: “B”');
    const field = document.body.appendChild(document.createElement('input'));
    await press('j', field);
    expect(location.pathname).toBe('/admin/tests/test-2');
    field.remove();
    await press('j');
    expect(location.pathname + location.search).toBe(
        '/admin/tests/test-3?package=p-1&item=i-3',
    );
});

it('goes back to the package when nothing is left to read', async () => {
    get.mockResolvedValue(review([waiting(1, { sample: true })]));
    await screen.render(<PackageBar packageId="p-1" itemId="i-1" />, reviewer);
    await press('j');
    expect(location.pathname).toBe('/admin/intake/p-1');
});
