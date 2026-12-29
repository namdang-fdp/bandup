// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/intake/api/packages';
import { MyPackage } from '@/features/intake/components/my-package';
import { MyPackages } from '@/features/intake/components/my-packages';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text } from '../../render';
import { finding, item, sent } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/intake/api/packages');

const t = messages.intake;
const screen = setup();

beforeEach(() => {
    vi.clearAllMocks();
    history.replaceState(null, '', '/my/packages');
});
afterEach(() => void vi.useRealTimers());

const summary = (
    changes: Partial<api.PackageSummary> = {},
): api.PackageSummary => ({
    id: 'p-1',
    type: 'DECK',
    title: 'Từ vựng',
    senderRef: 'x',
    submit: true,
    createdAt: '2026-12-26T03:00:00Z',
    total: 1,
    pending: 0,
    rejected: 0,
    drafts: 0,
    inReview: 0,
    published: 1,
    archived: 0,
    ...changes,
});
const listed = (...data: api.PackageSummary[]) =>
    vi
        .mocked(api.listPackages)
        .mockResolvedValue({ data, meta: { total: data.length } });
const row = (title: string) =>
    [...document.querySelectorAll('button')].find((one) =>
        one.textContent.includes(title),
    )!;

it('unfolds a package to its items', async () => {
    listed(summary());
    vi.mocked(api.getPackage).mockResolvedValue(
        sent(
            [
                item({
                    content: {
                        contentId: 'd-1',
                        title: 'Du lịch',
                        state: 'PUBLISHED',
                        newVersion: null,
                    },
                }),
            ],
            { type: 'DECK', submit: true },
        ),
    );
    await screen.render(<MyPackages />);
    expect(row('Từ vựng').textContent).toContain(t.state.PUBLISHED);
    expect(api.getPackage).not.toHaveBeenCalled();
    await click(row('Từ vựng'));
    expect(button('Du lịch')!.getAttribute('href')).toBe('/decks/d-1');
    // The name of a file means nothing once there is a title.
    expect(text()).not.toContain('de-1.json');
});

it('opens what the sender has to mend', async () => {
    listed(
        summary({ id: 'p-2', title: 'Trả về', published: 0, drafts: 1 }),
        summary({ id: 'p-3', title: 'Riêng', submit: false, drafts: 1 }),
    );
    vi.mocked(api.getPackage).mockResolvedValue(
        sent([item()], { submit: true }),
    );
    await screen.render(<MyPackages />);
    expect(api.getPackage).toHaveBeenCalledExactlyOnceWith('p-2');
    expect(row('Trả về').textContent).toContain(t.state.RETURNED);
    expect(row('Riêng').textContent).toContain(t.state.DRAFT);
});

it('shows one type of content', async () => {
    history.replaceState(null, '', '/my/packages?type=DECK');
    listed();
    await screen.render(<MyPackages />);
    expect(vi.mocked(api.listPackages).mock.lastCall![0]).toMatchObject({
        type: 'DECK',
    });
    expect(text()).toContain(t.mine.emptyType);
    expect(text()).not.toContain(t.type.LESSON);
});

it('says how to start when nothing was sent', async () => {
    listed();
    await screen.render(<MyPackages />);
    expect(text()).toContain(t.mine.emptyTitle);
    expect(button(t.mine.toConnect)!.getAttribute('href')).toBe(
        '/account/tokens/connect',
    );
});

it('says where an item is wrong and why', async () => {
    vi.mocked(api.getPackage).mockResolvedValue(
        sent([
            item({ id: 'i-1', ref: 'de-1.json' }),
            item({
                id: 'i-2',
                ref: 'de-2.json',
                state: 'REJECTED',
                content: null,
                findings: [
                    finding({
                        blocking: true,
                        code: 'ANSWER',
                        part: 'READING_PASSAGE_1',
                        group: 0,
                        question: 7,
                    }),
                    finding({
                        blocking: true,
                        code: 'INVALID_DATA',
                        text: 'kind: wrong type',
                    }),
                ],
            }),
            item({
                id: 'i-3',
                ref: 'de-3.json',
                findings: [
                    finding({
                        code: 'DUPLICATE',
                        text: '18/40 · <b>Đề Y</b>',
                        contentId: 'test-9',
                    }),
                    finding({ code: 'SOMETHING_NEW' }),
                    finding({ code: 'SENDER_NOTE', text: 'Trang 12 bị mờ' }),
                ],
            }),
        ]),
    );
    await screen.render(<MyPackage id="p-1" />);
    expect(text()).toContain('Đọc · Bài đọc 1 · Câu 7');
    expect(text()).toContain(messages.content.problem.ANSWER);
    expect(text()).toContain('kind: wrong type');
    expect(text()).toContain('Người gửi ghi chú: Trang 12 bị mờ');
    expect(text()).toContain('18/40 · <b>Đề Y</b>');
    expect(text()).toContain('SOMETHING_NEW');
    // What the sender has to mend comes first.
    expect(text().indexOf('de-2.json')).toBeGreaterThan(-1);
    expect(text().indexOf('de-2.json')).toBeLessThan(text().indexOf('Đề số 1'));
    expect(button('Đề số 1')!.getAttribute('href')).toBe('/my/tests/test-1');
});

it('shows a new version next to what is published', async () => {
    vi.mocked(api.getPackage).mockResolvedValue(
        sent([
            item({
                content: {
                    contentId: 'test-1',
                    title: 'Đề số 1',
                    state: 'PUBLISHED',
                    newVersion: { contentId: 'test-2', state: 'IN_REVIEW' },
                },
            }),
        ]),
    );
    await screen.render(<MyPackage id="p-1" />);
    expect(text()).toContain(t.state.PUBLISHED);
    expect(text()).toContain(t.state.IN_REVIEW);
    expect(button('Đề số 1')!.getAttribute('href')).toBe('/my/tests/test-1');
    expect(
        document.querySelector('a[href="/my/tests/test-2"]')!.textContent,
    ).toBe(t.newVersion);
});

it('looks again while items are waiting', async () => {
    vi.useFakeTimers();
    vi.mocked(api.getPackage).mockResolvedValue(
        sent([item({ state: 'PENDING', content: null })], { processing: true }),
    );
    await screen.render(<MyPackage id="p-1" />);
    expect(text()).toContain(t.processing);
    vi.mocked(api.getPackage).mockResolvedValue(sent([item()]));
    await act(async () => void (await vi.advanceTimersByTimeAsync(3000)));
    await settle();
    expect(text()).not.toContain(t.processing);
    const calls = vi.mocked(api.getPackage).mock.calls.length;
    await act(async () => void (await vi.advanceTimersByTimeAsync(10_000)));
    expect(api.getPackage).toHaveBeenCalledTimes(calls);
});
