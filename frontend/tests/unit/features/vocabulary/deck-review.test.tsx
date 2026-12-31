// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ReadingContext } from '@/components/reading';
import * as api from '@/features/vocabulary/api/deck-reviews';
import * as decks from '@/features/vocabulary/api/decks';
import * as ideas from '@/features/vocabulary/api/ideas';
import { DeckFlags } from '@/features/vocabulary/components/deck-flags';
import { DeckReview } from '@/features/vocabulary/components/deck-review';
import { IdeaReview } from '@/features/vocabulary/components/idea-review';
import { SharedDeck } from '@/features/vocabulary/components/shared-deck';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, setup, text, write } from '../../render';
import { paper } from '../practice/part-fixtures';
import { words } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/vocabulary/api/decks');
vi.mock('@/features/vocabulary/api/deck-reviews');
vi.mock('@/features/vocabulary/api/ideas');
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('@/components/ui/goey-toaster', () => ({ gooeyToast: toast }));

const t = messages.vocabulary;
const screen = setup();
const staff = { permissions: ['content:review', 'content:publish'] };
const submitted = (
    changes: Partial<api.SubmittedDeck> = {},
): api.SubmittedDeck => ({
    id: 'd-1',
    submissionId: 's-1',
    status: 'IN_REVIEW',
    shared: false,
    title: 'Môi trường',
    description: null,
    kind: null,
    shelf: null,
    topic: null,
    source: null,
    coverUrl: null,
    ownerName: 'An',
    own: false,
    submittedAt: '2026-12-26T03:00:00Z',
    copies: [],
    items: words(),
    history: [],
    testId: null,
    testTitle: null,
    partCode: null,
    ...changes,
});
const within = (onRead = vi.fn()) => ({
    back: { href: '/admin/intake/p-1', text: 'Về lô' },
    onward: '/admin/decks/d-2?package=p-1&item=i-2',
    bar: <p>Máy thấy</p>,
    onRead,
});

beforeEach(() => vi.resetAllMocks());

it('publishes the copy that was read, and goes on in its package', async () => {
    vi.mocked(api.getSubmitted).mockResolvedValue(submitted());
    const reading = within();
    await screen.render(
        <ReadingContext value={reading}>
            <DeckReview id="d-1" />
        </ReadingContext>,
        staff,
    );
    expect(reading.onRead.mock.calls).toEqual([['s-1']]);
    expect(text()).toContain('Máy thấy');
    expect(text()).toContain('landfill');
    await click(t.review.publish);
    expect(api.publishDeck).toHaveBeenCalledWith('d-1', 's-1');
    expect(router.push).toHaveBeenCalledWith(reading.onward);
});

it('says what the deck is about and where its words come from', async () => {
    vi.mocked(api.getSubmitted).mockResolvedValue(
        submitted({
            shelf: 'WORK_OFFICE',
            kind: 'READING',
            topic: 'ENVIRONMENT',
            source: 'Cambridge 18, Test 1',
        }),
    );
    await screen.render(<DeckReview id="d-1" />, staff);
    expect(text()).toContain(
        `${t.discover.shelf.WORK_OFFICE} · ${t.discover.kind.READING} · ${messages.content.topic.ENVIRONMENT} · Cambridge 18, Test 1`,
    );
});

it('reads again when the owner was faster', async () => {
    vi.mocked(api.getSubmitted).mockResolvedValue(submitted());
    vi.mocked(api.publishDeck).mockRejectedValue(
        new ApiError(409, 'DECK_OUTDATED'),
    );
    await screen.render(<DeckReview id="d-1" />, staff);
    vi.mocked(api.getSubmitted).mockResolvedValue(
        submitted({ submissionId: 's-2', title: 'Môi trường 2' }),
    );
    await click(t.review.publish);
    expect(toast.error).toHaveBeenCalledWith(
        t.review.refused,
        messages.errors.DECK_OUTDATED,
    );
    expect(text()).toContain('Môi trường 2');
    expect(router.push).not.toHaveBeenCalled();
});

it('needs a reason to return, and leaves an own deck to others', async () => {
    vi.mocked(api.getSubmitted).mockResolvedValue(submitted());
    await screen.render(<DeckReview id="d-1" />, staff);
    await click(t.review.return);
    const send = () =>
        [...document.querySelectorAll('[role=dialog] button')].find(
            (one) => one.textContent === t.review.return,
        ) as HTMLButtonElement;
    expect(send().disabled).toBe(true);
    await write(document.querySelector('textarea')!, ' Thẻ 3 sai ');
    await click(send());
    expect(api.returnDeck).toHaveBeenCalledWith('d-1', 's-1', 'Thẻ 3 sai');

    vi.mocked(api.getSubmitted).mockResolvedValue(submitted({ own: true }));
    await screen.render(<DeckReview key="own" id="d-1" />, staff);
    expect(text()).toContain(messages.errors.OWN_DECK);
    expect(button(t.review.publish)).toBeUndefined();
    await screen.render(<DeckReview key="admin" id="d-1" />, {
        permissions: [...staff.permissions, 'user:manage'],
    });
    expect(button(t.review.publish)).toBeDefined();
});

it('reports a shared deck, and closes the report', async () => {
    vi.mocked(decks.getSharedDeck).mockResolvedValue({
        id: 'd-1',
        title: 'Môi trường',
        description: null,
        coverUrl: null,
        source: null,
        reading: null,
        items: words(),
    });
    await screen.render(<SharedDeck id="d-1" />);
    expect(button(t.review.open)).toBeUndefined();
    await click(t.report.open);
    await click(
        [...document.querySelectorAll('label')].find(
            (one) => one.textContent === t.report.reason.TYPO,
        )!,
    );
    await click(t.report.send);
    expect(api.reportDeck).toHaveBeenCalledWith('d-1', {
        reason: 'TYPO',
        note: undefined,
    });

    vi.mocked(api.listFlags).mockResolvedValue({
        data: [
            {
                id: 'f-1',
                reason: 'COPYRIGHT',
                note: 'Chép sách X',
                createdAt: '2026-12-26T03:00:00Z',
                deckId: 'd-1',
                deckTitle: 'Môi trường',
                deckStatus: 'PUBLISHED',
                own: false,
                packageId: 'p-1',
                packageTitle: 'Sách X',
            },
        ],
        meta: { total: 1 },
    });
    await screen.render(<DeckFlags />, staff);
    expect(button('Môi trường')!.getAttribute('href')).toBe('/admin/decks/d-1');
    expect(button('Lô “Sách X”')!.getAttribute('href')).toBe(
        '/admin/intake/p-1',
    );
    await click(messages.content.flags.resolve);
    expect(vi.mocked(api.resolveFlag).mock.calls[0][0]).toBe('f-1');
});

it('publishes one question of a package', async () => {
    vi.mocked(ideas.getManaged).mockResolvedValue({
        id: 'q-1',
        status: 'IN_REVIEW',
        kind: 'WRITING',
        topic: 'TRAVEL',
        promptEn: 'How do you get ready for a trip?',
        promptVi: 'Bạn chuẩn bị cho chuyến đi thế nào?',
    });
    const reading = within();
    await screen.render(
        <ReadingContext value={reading}>
            <IdeaReview id="q-1" />
        </ReadingContext>,
    );
    expect(reading.onRead.mock.calls).toEqual([['q-1']]);
    await click(messages.ideas.review.publish);
    expect(ideas.publishQuestion).toHaveBeenCalledWith('q-1');
    expect(router.push).toHaveBeenCalledWith(reading.onward);
});

it('links a deck to a part of a test, and reads no cards again', async () => {
    vi.mocked(api.getSubmitted).mockResolvedValue(submitted());
    vi.mocked(api.listTestParts).mockResolvedValue([paper('t-1', 'Đề mẫu')]);
    vi.mocked(api.linkDeck).mockResolvedValue(
        submitted({
            testId: 't-1',
            testTitle: 'Đề mẫu',
            partCode: 'READING_PASSAGE_2',
        }),
    );
    await screen.render(<DeckReview id="d-1" />, staff);
    const link = t.review.reading;
    expect(text()).toContain(link.none);
    await click(link.change);
    const save = button(link.save) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    for (const [name, option] of [
        [link.test, 'Đề mẫu'],
        [link.part, 'Bài đọc 2'],
    ]) {
        const trigger = document.querySelector<HTMLElement>(
            `[role=combobox][aria-label="${name}"]`,
        )!;
        await act(async () => {
            trigger.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
            );
        });
        const item = [
            ...document.querySelectorAll<HTMLElement>('[role=option]'),
        ].find((one) => one.textContent!.includes(option))!;
        await act(async () => {
            item.focus();
            item.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
            );
        });
    }
    await click(link.save);
    expect(api.linkDeck).toHaveBeenCalledWith('d-1', {
        testId: 't-1',
        partCode: 'READING_PASSAGE_2',
    });
    expect(text()).toContain('Đề mẫu · ');
    expect(api.getSubmitted).toHaveBeenCalledOnce();
});

it('lets who may not publish only see the part', async () => {
    vi.mocked(api.getSubmitted).mockResolvedValue(
        submitted({
            testId: 't-1',
            testTitle: 'Đề mẫu',
            partCode: 'READING_PASSAGE_2',
        }),
    );
    await screen.render(<DeckReview id="d-1" />, {
        permissions: ['content:review'],
    });
    expect(text()).toContain('Đề mẫu · ');
    expect(button(t.review.reading.change)).toBeUndefined();
});
