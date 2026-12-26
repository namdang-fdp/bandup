// @vitest-environment jsdom
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/intake/api/packages';
import { MyPackage } from '@/features/intake/components/my-package';
import { MyPackages } from '@/features/intake/components/my-packages';
import messages from '../../../../messages/vi.json';
import { button, settle, setup, text } from '../../render';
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

it('lists what was sent and what went wrong', async () => {
    vi.mocked(api.listPackages).mockResolvedValue({
        data: [
            {
                id: 'p-1',
                type: 'TEST',
                title: 'Sách X',
                senderRef: 'x',
                submit: true,
                createdAt: '2026-12-26T03:00:00Z',
                total: 40,
                pending: 0,
                rejected: 2,
            },
        ],
        meta: { total: 1 },
    });
    await screen.render(<MyPackages />);
    expect(button('Sách X')!.getAttribute('href')).toBe('/my/packages/p-1');
    expect(text()).toContain('40 mục');
    expect(text()).toContain('2 hỏng');
});

it('says how to start when nothing was sent', async () => {
    vi.mocked(api.listPackages).mockResolvedValue({
        data: [],
        meta: { total: 0 },
    });
    await screen.render(<MyPackages />);
    expect(text()).toContain(t.mine.emptyTitle);
    expect(button(t.mine.toTokens)!.getAttribute('href')).toBe(
        '/account/tokens',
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
                ],
            }),
        ]),
    );
    await screen.render(<MyPackage id="p-1" />);
    expect(text()).toContain('Đọc · Bài đọc 1 · Câu 7');
    expect(text()).toContain(messages.content.problem.ANSWER);
    expect(text()).toContain('kind: wrong type');
    expect(text()).toContain('18/40 · <b>Đề Y</b>');
    expect(text()).toContain('SOMETHING_NEW');
    // What the sender has to mend comes first.
    expect(text().indexOf('de-2.json')).toBeLessThan(
        text().indexOf('de-1.json'),
    );
    expect(button('Đề số 1')!.getAttribute('href')).toBe('/my/tests/test-1');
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
