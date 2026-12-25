import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { Direction } from '../api/decks';
import { getDue, getToday, listWords, type WordQuery } from '../api/reviews';

/** Everything that changes when an answer arrives. */
export const reviewsKey = ['vocabulary', 'reviews'];

export const useToday = (enabled = true) =>
    useQuery({
        queryKey: [...reviewsKey, 'today'],
        queryFn: getToday,
        enabled,
    });

export const useWords = (query: WordQuery) =>
    useQuery({
        queryKey: [...reviewsKey, 'words', query],
        queryFn: () => listWords(query),
        placeholderData: keepPreviousData,
    });

/** The words of one round: read once, and forgotten when the round is left. */
export const useDue = (direction: Direction, round: number, enabled: boolean) =>
    useQuery({
        queryKey: ['vocabulary', 'due', direction, round],
        queryFn: () => getDue(direction),
        enabled,
        staleTime: Infinity,
        gcTime: 0,
    });
