import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
    playable,
    type Need,
} from '../../../../frontend/src/features/vocabulary/utils/playable';
import { withPending } from '../../../../frontend/src/features/vocabulary/utils/progress';
import type { PendingAnswer } from './answer-queue';
import {
    getDeck,
    getDue,
    getSharedDeck,
    getToday,
    listDecks,
    listSharedDecks,
    type Deck,
    type Direction,
    type VocabCard,
} from './api';
import { deckKey, decksKey, reviewsKey, vocabularyKey } from './keys';
import { answered, startRound, viewRound } from './round';

export const useDecks = () =>
    useQuery({ queryKey: decksKey, queryFn: listDecks });
/** Among the decks, because it says which of them are saved copies. */
export const useSharedDecks = () =>
    useQuery({ queryKey: [...decksKey, 'shared'], queryFn: listSharedDecks });
export const useSharedDeck = (id: string) =>
    useQuery({
        queryKey: [...vocabularyKey, 'shared', id],
        queryFn: () => getSharedDeck(id),
    });
export const useDeck = (id: string) =>
    useQuery({ queryKey: deckKey(id), queryFn: () => getDeck(id) });
export const useToday = (enabled = true) =>
    useQuery({
        queryKey: [...reviewsKey, 'today'],
        queryFn: getToday,
        enabled,
    });
/** The words of one round: read once, and forgotten when the round is left. */
export const useDue = (direction: Direction, round: number, enabled: boolean) =>
    useQuery({
        queryKey: [...vocabularyKey, 'due', direction, round],
        queryFn: () => getDue(direction),
        enabled,
        staleTime: Infinity,
        gcTime: 0,
    });

/** The deck with the answers that still wait on this phone. */
export const useStudied = (deck: Deck, pending: PendingAnswer[]) =>
    useMemo(
        () => ({ ...deck, items: withPending(deck.items, pending) }),
        [deck, pending],
    );
/** The ids of the cards that have what a way to study needs. */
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
    queryKey = vocabularyKey,
) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: action,
        onSuccess: () => queries.invalidateQueries({ queryKey }),
    });
}

/** One round over the cards that `start` picks. `cards` may change meanwhile. */
export function useRound(cards: VocabCard[], start: () => VocabCard[]) {
    const [state, set] = useState(() => startRound(start()));
    const view = viewRound(state, cards);
    const { card } = view;
    return {
        ...view,
        next: (right: boolean) =>
            card && set((now) => answered(now, card.id, right)),
    };
}
export type Round = ReturnType<typeof useRound>;

/**
 * Milliseconds since this question appeared. Undefined once the app was left, because then nobody
 * knows how much of that time was spent thinking.
 */
export function useAnswerTime() {
    const start = useRef<number>(null);
    useEffect(() => {
        start.current =
            AppState.currentState === 'active' ? performance.now() : null;
        const listener = AppState.addEventListener('change', (state) => {
            if (state !== 'active') start.current = null;
        });
        return () => listener.remove();
    }, []);
    return () =>
        start.current === null
            ? undefined
            : Math.round(performance.now() - start.current);
}
