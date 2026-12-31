import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
    getSubmitted,
    listFlags,
    listSteps,
    listWaiting,
} from '../api/deck-reviews';
import { deckKey } from './use-decks';

const reviewKey = ['vocabulary', 'deck-review'];

export const submittedKey = (id: string) => [...reviewKey, 'one', id];

export const useDeckSteps = (id: string) =>
    useQuery({
        queryKey: [...deckKey(id), 'steps'],
        queryFn: () => listSteps(id),
    });

export const useWaitingDecks = (page: number, size: number) =>
    useQuery({
        queryKey: [...reviewKey, 'waiting', page, size],
        queryFn: () => listWaiting({ page, size }),
        placeholderData: keepPreviousData,
    });

/** Nothing reads again by itself: a reviewer must not publish what they did not see. */
export const useSubmittedDeck = (id: string) =>
    useQuery({
        queryKey: submittedKey(id),
        queryFn: () => getSubmitted(id),
        staleTime: Infinity,
        gcTime: 0,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

export const useDeckFlags = (page: number, size: number) =>
    useQuery({
        queryKey: [...reviewKey, 'flags', page, size],
        queryFn: () => listFlags({ page, size }),
        placeholderData: keepPreviousData,
    });
