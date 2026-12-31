// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SharedPage from '@/app/(identity)/(workspace)/(menu)/decks/shared/page';
import * as api from '@/features/vocabulary/api/decks';
import { Decks } from '@/features/vocabulary/components/decks';
import {
    goalOf,
    suggestions,
    withOwn,
} from '@/features/vocabulary/utils/shelves';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, settle, setup, text } from '../../render';
import { card, deck, sharedSummary, summary } from './fixtures';

const redirect = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', async () => ({
    ...(await import('../../navigation')),
    redirect,
}));
vi.mock('@/features/vocabulary/api/decks');
vi.mock('@/features/vocabulary/api/deck-reviews');
vi.mock('@/components/ui/goey-toaster', () => ({
    gooeyToast: { success: vi.fn(), error: vi.fn() },
}));

const t = messages.vocabulary.discover;
const screen = setup();
const lists = (mine: api.DeckSummary[], shared: api.SharedDeckSummary[]) => {
    vi.mocked(api.listDecks).mockResolvedValue({
        data: mine,
        meta: { total: mine.length },
    });
    vi.mocked(api.listSharedDecks).mockResolvedValue({
        data: shared,
        meta: { total: shared.length },
    });
};
/** The deck to study now, and what is said about it. */
const today = () =>
    document.querySelector('section:has(h3) h3')?.textContent ?? '';
const headings = () =>
    [...document.querySelectorAll('h2')].map((h2) => h2.textContent);
const studied = (id: string, day: number, changes = {}) =>
    summary({
        id,
        title: `Của tôi ${id}`,
        itemCount: 13,
        knownCount: 5,
        lastStudiedAt: `2026-12-${day}T01:00:00Z`,
        ...changes,
    });

beforeEach(() => {
    vi.resetAllMocks();
    const go = (href: string) => history.replaceState(null, '', href);
    router.push.mockImplementation(go);
    router.replace.mockImplementation(go);
    history.replaceState(null, '', '/decks');
    vi.mocked(api.getSharedDeck).mockImplementation(async (id) => ({
        id,
        title: 'Urban farming',
        description: null,
        coverUrl: null,
        source: 'Sách mẫu Test 3 – P2',
        reading: null,
        items: Array.from({ length: 6 }, (_, i) =>
            card(`word${i}`, `nghĩa ${i}`),
        ),
    }));
    vi.mocked(api.copySharedDeck).mockResolvedValue(deck([], { id: 'mine' }));
});

describe('what to study next', () => {
    const ids = (...of: Parameters<typeof suggestions>) =>
        suggestions(...of).map((one) => one.deck.id);

    it('goes from started decks to the same topic, my new ones and the rest', () => {
        const mine = [
            summary({ id: 'new' }),
            studied('older', 20),
            studied('latest', 28, { topic: 'ENVIRONMENT' }),
        ];
        const shared = [
            sharedSummary('newest'),
            sharedSummary('alike', { topic: 'ENVIRONMENT' }),
        ];
        expect(suggestions(mine, shared)).toMatchObject([
            { deck: { id: 'latest' }, started: true },
            { deck: { id: 'older' }, started: true },
            { deck: { id: 'alike' }, topic: 'ENVIRONMENT' },
            { deck: { id: 'new' }, started: false },
            { deck: { id: 'newest' } },
        ]);
    });

    it('leaves out what is known, empty or saved', () => {
        expect(
            ids(
                [
                    studied('known', 28, { knownCount: 13, topic: 'HEALTH' }),
                    summary({ id: 'empty', itemCount: 0, knownCount: 0 }),
                ],
                [
                    sharedSummary('saved', { savedDeckId: 'known' }),
                    sharedSummary('other'),
                    // A deck I know still says what I like.
                    sharedSummary('alike', { topic: 'HEALTH' }),
                ],
            ),
        ).toEqual(['alike', 'other']);
    });

    it('takes the topic of the last deck only, and never "another topic"', () => {
        const shared = [
            sharedSummary('a'),
            sharedSummary('b', { topic: 'WORK' }),
            sharedSummary('c', { topic: 'OTHER' }),
        ];
        const older = studied('older', 20, { topic: 'WORK', knownCount: 13 });
        const latest = (topic: 'OTHER' | null) =>
            studied('latest', 28, { topic, knownCount: 13 });
        expect(ids([older, latest(null)], shared)).toEqual(['a', 'b', 'c']);
        expect(ids([older, latest('OTHER')], shared)).toEqual(['a', 'b', 'c']);
        expect(ids([older], shared)).toEqual(['b', 'a', 'c']);
    });

    it('does not offer me a copy of my own deck', () => {
        const [own] = withOwn([sharedSummary('d-1')], [summary()]);
        expect(own.savedDeckId).toBe('d-1');
    });

    it('finds the goal of a deck, and keeps what it does not know', () => {
        const goal = (shelf: unknown, kind: unknown = null) =>
            goalOf({ shelf, kind } as Parameters<typeof goalOf>[0]);
        expect(goal('WORK_MONEY')).toBe('WORK');
        expect(goal('B1_TOPICS')).toBe('B1');
        expect(goal('EXAM_TOPICS', 'READING')).toBe('EXAM');
        expect(goal(null, 'SPELLING')).toBe('BOOKS');
        expect(goal(null)).toBe('OTHER');
        expect(goal('FROM_A_NEWER_SERVER')).toBe('OTHER');
    });
});

it('suggests a deck with its reason, and another one until it starts again', async () => {
    lists(
        [studied('a', 28, { topic: 'ENVIRONMENT' })],
        [sharedSummary('b', { topic: 'ENVIRONMENT' }), sharedSummary('c')],
    );
    await screen.render(<Decks />);
    expect(today()).toBe('Của tôi a');
    expect(text()).toContain('Bạn thuộc 5/13 từ');
    expect(button(t.study)!.getAttribute('href')).toBe('/decks/a');
    await click(t.another);
    expect(today()).toBe('Bộ b');
    expect(text()).toContain('Cùng chủ đề Môi trường');
    await click(t.another);
    expect(today()).toBe('Bộ c');
    expect(text()).not.toMatch(/Cùng chủ đề|Bạn thuộc/);
    await click(t.another);
    expect(today()).toBe('Của tôi a');
});

const doors = () =>
    [...document.querySelectorAll('a[href*="goal="]')].map((door) => [
        door.getAttribute('href'),
        door.closest('article')!.textContent,
    ]);

it('says how big the library is and has a door for each goal with decks', async () => {
    lists(
        [studied('mine', 28), studied('new', 28, { lastStudiedAt: null })],
        [
            sharedSummary('a', { shelf: 'WORK_MONEY', kind: null }),
            sharedSummary('b', {
                shelf: 'WORK_OFFICE',
                kind: null,
                savedDeckId: 'mine',
            }),
            sharedSummary('c', { savedDeckId: 'new' }),
            sharedSummary('d', { kind: null }),
        ],
    );
    await screen.render(<Decks />);
    expect(text()).toContain('4 bộ · 52 thẻ');
    const [work, books, other] = doors();
    expect(doors()).toHaveLength(3);
    expect(work[0]).toBe('/decks?goal=WORK');
    expect(work[1]).toContain('2 bộ');
    expect(work[1]).toContain('Đã học 1/2 bộ');
    expect(books[1]).toContain(t.goal.BOOKS);
    // Saved, but not studied.
    expect(books[1]).not.toContain('Đã học');
    expect(other[1]).toContain(t.goal.OTHER);
});

it('reads every page of the library, and no deck twice', async () => {
    const all = Array.from({ length: 161 }, (_, i) => sharedSummary(`${i}`));
    lists([], all);
    vi.mocked(api.listSharedDecks).mockImplementation(
        async ({ page = 0, size = 20 }) => ({
            // One more was published between the two requests.
            data: all.slice(page * size - page, (page + 1) * size - page),
            meta: { total: all.length },
        }),
    );
    await screen.render(<Decks />);
    expect(api.listSharedDecks).toHaveBeenCalledTimes(2);
    expect(doors()[0][1]).toContain('161 bộ');
});

it('finds decks by name and words with the deck they are in', async () => {
    lists(
        [],
        [
            sharedSummary('a', { title: 'Invoice và hợp đồng' }),
            sharedSummary('b', { title: 'Tiền bạc' }),
            sharedSummary('c', { title: 'Kế toán', savedDeckId: 'mine' }),
        ],
    );
    const word = (deckId: string, title: string) => ({
        term: `invoice ${deckId}`,
        meaningVi: 'hoá đơn',
        deckId,
        title,
    });
    vi.mocked(api.findSharedWords).mockResolvedValue([
        word('b', 'Tiền bạc'),
        word('c', 'Kế toán'),
        word('new', 'Vừa đăng'),
    ]);
    history.replaceState(null, '', '/decks?title=invoice');
    await screen.render(<Decks />);
    expect(api.findSharedWords).toHaveBeenCalledExactlyOnceWith('invoice');
    expect(headings()).toEqual([t.decks, t.wordList]);
    expect(button('Invoice và hợp đồng')).toBeTruthy();
    expect(text()).toContain('hoá đơn');
    expect(button('Kế toán')!.getAttribute('href')).toBe('/decks/mine');
    expect(button('Vừa đăng')!.getAttribute('href')).toBe('/decks/shared/new');
    await click('Tiền bạc');
    expect(document.querySelector('[role=dialog]')!.textContent).toContain(
        'Tiền bạc',
    );
});

it('says when no deck has the word, and does not ask for one letter', async () => {
    lists([], [sharedSummary('a')]);
    vi.mocked(api.findSharedWords).mockResolvedValue([]);
    history.replaceState(null, '', '/decks?title=x');
    await screen.render(<Decks />);
    expect(api.findSharedWords).not.toHaveBeenCalled();
    expect(headings()).toContain(t.goals);
    history.replaceState(null, '', '/decks?title=xyz');
    await screen.render(<Decks key="none" />);
    expect(text()).toContain(t.nothing);
    expect(headings()).toEqual([]);
});

it('gives somebody new a deck to start with, or says the library is empty', async () => {
    lists([], [sharedSummary('a')]);
    await screen.render(<Decks />);
    expect(today()).toBe('Bộ a');
    lists([], []);
    await screen.render(<Decks key="empty" />);
    expect(text()).toContain(messages.vocabulary.shared.empty);
    expect(headings()).toEqual([]);
});

it('opens my copy of a deck that was saved', async () => {
    lists([], [sharedSummary('a', { savedDeckId: 'mine' })]);
    history.replaceState(null, '', '/decks?goal=BOOKS');
    await screen.render(<Decks />);
    expect(text()).toContain(t.saved);
    expect(button('Bộ a')!.getAttribute('href')).toBe('/decks/mine');
});

it('goes from the library to studying in two presses, and copies once', async () => {
    lists([], [sharedSummary('a')]);
    history.replaceState(null, '', '/decks?goal=BOOKS');
    await screen.render(<Decks />);
    await click('Bộ a');
    const dialog = document.querySelector('[role=dialog]')!;
    // Only here, not on the shelf behind it.
    expect(dialog.textContent).toContain('13 từ · Sách mẫu Test 3, bài đọc 2');
    expect(text().split('Sách mẫu')).toHaveLength(2);
    expect(dialog.textContent).toContain('word4');
    expect(dialog.textContent).not.toContain('word5');
    expect(button(t.all)!.getAttribute('href')).toBe('/decks/shared/a');

    vi.mocked(api.copySharedDeck).mockRejectedValueOnce(
        new ApiError(409, 'TOO_MANY_DECKS'),
    );
    await click(t.today);
    expect(text()).toContain(messages.errors.TOO_MANY_DECKS);
    expect(router.push).not.toHaveBeenCalled();
    vi.mocked(api.copySharedDeck).mockClear();
    const start = button(t.today)!;
    // Both before React shows anything.
    await act(async () => {
        start.click();
        start.click();
    });
    await settle();
    expect(api.copySharedDeck).toHaveBeenCalledExactlyOnceWith('a');
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/decks/mine');
});

it('still shows the library when my decks cannot be read', async () => {
    lists([], [sharedSummary('a')]);
    vi.mocked(api.listDecks).mockRejectedValue(
        new ApiError(null, 'NETWORK_ERROR'),
    );
    await screen.render(<Decks />);
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    expect(headings()).toContain(t.goals);
});

const sections = () =>
    [...document.querySelectorAll('section:has(h2)')].map((section) => [
        section.querySelector('h2')!.textContent,
        ...[...section.querySelectorAll('h3')].map((h3) => h3.textContent),
    ]);

it('shows the decks for a goal in groups and filters them by level', async () => {
    const work = (
        id: string,
        shelf: 'WORK_MONEY' | 'WORK_OFFICE',
        level: 'B1' | 'B2' | null,
    ) => sharedSummary(id, { shelf, level, kind: null });
    lists(
        [],
        [
            work('a', 'WORK_MONEY', 'B2'),
            work('b', 'WORK_OFFICE', 'B1'),
            work('c', 'WORK_OFFICE', 'B2'),
            work('d', 'WORK_OFFICE', null),
            sharedSummary('e'),
        ],
    );
    history.replaceState(null, '', '/decks?goal=WORK');
    await screen.render(<Decks />);
    expect(document.querySelector('h1')!.textContent).toBe(t.goal.WORK);
    expect(text()).toContain(`4 bộ · ${t.goalText.WORK}`);
    expect(sections()).toEqual([
        [t.shelf.WORK_OFFICE, 'Bộ b', 'Bộ c', 'Bộ d'],
        [t.shelf.WORK_MONEY, 'Bộ a'],
    ]);
    const chips = [...document.querySelectorAll('[role=radio]')];
    expect(chips.map((chip) => chip.textContent)).toEqual([
        t.allLevels,
        'B1 · 1',
        'B2 · 2',
    ]);
    // The mock changes the address without telling anybody, so it is read again.
    await click('B1 · 1');
    expect(location.search).toBe('?goal=WORK&level=B1');
    await screen.render(<Decks key="level" />);
    expect(sections()).toEqual([[t.shelf.WORK_OFFICE, 'Bộ b']]);
    await click(t.allLevels);
    expect(location.search).toBe('?goal=WORK');
    await screen.render(<Decks key="all" />);
    expect(sections()).toHaveLength(2);
});

it('sorts the words of books by kind and filters them by topic', async () => {
    lists(
        [],
        [
            sharedSummary('a', { topic: 'ENVIRONMENT' }),
            sharedSummary('b', { topic: 'SCIENCE' }),
            sharedSummary('c', { kind: 'SPELLING' }),
        ],
    );
    history.replaceState(null, '', '/decks?goal=BOOKS');
    await screen.render(<Decks />);
    expect(sections()).toEqual([
        [t.kind.READING, 'Bộ a', 'Bộ b'],
        [t.kind.SPELLING, 'Bộ c'],
    ]);
    await click('Khoa học');
    expect(location.search).toBe('?goal=BOOKS&topic=SCIENCE');
    await screen.render(<Decks key="topic" />);
    expect(sections()).toEqual([[t.kind.READING, 'Bộ b']]);
});

it('has no groups or chips where there is only one', async () => {
    lists(
        [],
        [
            sharedSummary('a', {
                title: 'B1 · Du lịch',
                shelf: 'B1_TOPICS',
                kind: null,
                level: 'B1',
            }),
        ],
    );
    history.replaceState(null, '', '/decks?goal=B1');
    await screen.render(<Decks />);
    expect(headings()).toEqual(['Du lịch']);
    expect(document.querySelector('[role=radio]')).toBeNull();
});

it('sends the old address of the library to the decks', () => {
    SharedPage();
    expect(redirect).toHaveBeenCalledWith('/decks');
});
