import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import {
    findSharedWords,
    getDeck,
    getSharedDeck,
    listDecks,
    listSharedDecks,
    type Deck,
    type DeckFilter,
    type Direction,
    type VocabCard,
} from '../api/decks';
import { useAccount } from '@/lib/auth/use-account';
import type { PendingAnswer } from '../utils/answer-store';
import { playable, type Need } from '../utils/playable';
import { withPending } from '../utils/progress';

export const decksKey = ['vocabulary', 'decks'];
const sharedKey = ['vocabulary', 'shared'];
export const deckKey = (id: string) => ['vocabulary', 'deck', id];

export const useDecks = (filter: DeckFilter) =>
    useQuery({
        queryKey: [...decksKey, filter],
        queryFn: () => listDecks(filter),
        placeholderData: keepPreviousData,
    });

/**
 * Every page of a list.
 *
 * shortcut: one request after another for each 100 decks. Past a thousand, let the server count
 * each goal and read only the one that is open.
 */
async function everyPage<Item extends { id: string }>(
    read: (filter: {
        page: number;
        size: number;
    }) => Promise<{ data: Item[]; meta: { total: number } }>,
) {
    // By id: a deck that is added meanwhile moves the last one to the next page.
    const items = new Map<string, Item>();
    const size = 100;
    for (let page = 0; ; page++) {
        const { data, meta } = await read({ page, size });
        for (const item of data) items.set(item.id, item);
        if ((page + 1) * size >= meta.total) return [...items.values()];
    }
}

export const useAllDecks = () =>
    useQuery({
        queryKey: [...decksKey, 'all'],
        queryFn: () => everyPage(listDecks),
    });

/** Among the decks, because it says which of them are saved copies. */
export const useSharedDecks = () =>
    useQuery({
        queryKey: [...decksKey, 'shared'],
        queryFn: () => everyPage(listSharedDecks),
    });

export const useSharedWords = (query: string) =>
    useQuery({
        queryKey: [...sharedKey, 'words', query],
        queryFn: () => findSharedWords(query),
    });

export const useSharedDeck = (id: string) =>
    useQuery({
        queryKey: [...sharedKey, id],
        queryFn: () => getSharedDeck(id),
    });

export const useMay = (permission: string) =>
    useAccount().session.permissions.includes(permission);

export const useDeck = (id: string) =>
    useQuery({ queryKey: deckKey(id), queryFn: () => getDeck(id) });

/** The deck with the answers that still wait in this browser. */
export const useStudied = (deck: Deck, pending: PendingAnswer[]) =>
    useMemo(
        () => ({ ...deck, items: withPending(deck.items, pending) }),
        [deck, pending],
    );

/** The ids of the cards that have what a way to study needs. Answers change no text, so give it the deck as it was read. */
export const usePlayable = (
    cards: VocabCard[],
    direction: Direction,
    need?: Need,
) =>
    useMemo(
        () => new Set(playable(cards, direction, need).map(({ id }) => id)),
        [cards, direction, need],
    );

/** A change to a deck or its cards. What `queryKey` covers is read again after it. */
export function useDeckAction<Input, Output>(
    action: (input: Input) => Promise<Output>,
    queryKey = ['vocabulary'],
) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: action,
        // Offline it has to say so, instead of waiting without a word.
        networkMode: 'always',
        onSuccess: () => queries.invalidateQueries({ queryKey }),
    });
}
