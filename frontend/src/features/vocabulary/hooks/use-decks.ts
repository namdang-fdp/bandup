import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';
import {
    getDeck,
    getSharedDeck,
    listDecks,
    listSharedDecks,
    type Deck,
    type DeckFilter,
    type Direction,
    type SharedDeckFilter,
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

/** Among the decks, because it says which of them are saved copies. */
export const useSharedDecks = (filter: SharedDeckFilter) =>
    useQuery({
        queryKey: [...decksKey, 'shared', filter],
        queryFn: () => listSharedDecks(filter),
        placeholderData: keepPreviousData,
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
