// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SharedPage from '@/app/(identity)/(workspace)/(menu)/decks/shared/page';
import * as api from '@/features/vocabulary/api/decks';
import { Decks } from '@/features/vocabulary/components/decks';
import {
    shelfOf,
    suggestions,
    withOwn,
} from '@/features/vocabulary/utils/shelves';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { router } from '../../navigation';
import { button, click, settle, setup, text, write } from '../../render';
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
const list = messages.vocabulary.list;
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

    it('puts every other kind on the last shelf', () => {
        expect(
            (['PARAPHRASE', 'SPELLING', null] as const).map((kind) =>
                shelfOf({ kind }),
            ),
        ).toEqual(['PARAPHRASE', 'OTHER', 'OTHER']);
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

it('shows only shelves that hold something', async () => {
    lists([], [sharedSummary('a'), sharedSummary('b', { kind: 'SPELLING' })]);
    await screen.render(<Decks />);
    expect(headings()).toEqual([t.today, t.kind.READING, t.kind.OTHER]);
    expect(button(`Xem tất cả: ${t.kind.READING}`)!.getAttribute('href')).toBe(
        '/decks?kind=READING',
    );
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
    await screen.render(<Decks />);
    expect(text()).toContain(t.saved);
    expect(button('Bộ a')!.getAttribute('href')).toBe('/decks/mine');
});

it('goes from the library to studying in two presses, and copies once', async () => {
    lists([], [sharedSummary('a')]);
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
    expect(headings()).toContain(t.kind.READING);
});

it('filters one whole shelf by topic and name', async () => {
    lists(
        [],
        [
            sharedSummary('a', { title: 'Green roofs', topic: 'ENVIRONMENT' }),
            sharedSummary('b', { title: 'Palm oil', topic: 'ENVIRONMENT' }),
            sharedSummary('c', { title: 'Space junk', topic: 'SCIENCE' }),
            sharedSummary('d', { title: 'Sách', kind: 'PARAPHRASE' }),
        ],
    );
    history.replaceState(null, '', '/decks?kind=READING');
    await screen.render(<Decks />);
    const names = () =>
        [...document.querySelectorAll('article h2')].map(
            (h2) => h2.textContent,
        );
    expect(names()).toEqual(['Green roofs', 'Palm oil', 'Space junk']);
    const chips = [...document.querySelectorAll('[role=radio]')];
    expect(chips.map((chip) => chip.textContent)).toEqual([
        'Môi trường',
        'Khoa học',
    ]);
    // The mock changes the address without telling anybody, so it is read again.
    await click('Môi trường');
    expect(location.search).toBe('?kind=READING&topic=ENVIRONMENT');
    await screen.render(<Decks key="topic" />);
    expect(names()).toEqual(['Green roofs', 'Palm oil']);
    history.replaceState(
        null,
        '',
        '/decks?kind=READING&topic=ENVIRONMENT&title=space',
    );
    await screen.render(<Decks key="title" />);
    expect(text()).toContain(list.noMatch);
    await click(list.clear);
    expect(location.search).toBe('?kind=READING');
    const search = document.querySelector<HTMLInputElement>('[type=search]')!;
    await write(search, 'palm');
    expect(search.value).toBe('palm');
});

it('sends the old address of the library to the decks', () => {
    SharedPage();
    expect(redirect).toHaveBeenCalledWith('/decks');
});
