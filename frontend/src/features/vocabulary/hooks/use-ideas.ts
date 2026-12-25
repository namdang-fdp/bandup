import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getIdea, getIdeas, listMissing } from '../api/ideas';

/** Below `vocabulary`, so deleting a card or a deck also reads these again. */
const ideasKey = ['vocabulary', 'ideas'];

export const useIdeas = () =>
    useQuery({
        queryKey: [...ideasKey, 'questions'],
        queryFn: getIdeas,
        // An answer that waits keeps the next one from being submitted.
        refetchInterval: ({ state }) =>
            state.data?.questions.some(
                ({ latest }) => latest?.status === 'SUBMITTED',
            )
                ? 5000
                : false,
    });

export const useIdea = (id: string) =>
    useQuery({
        queryKey: [...ideasKey, 'answer', id],
        queryFn: () => getIdea(id),
        refetchInterval: ({ state }) =>
            state.data?.status === 'SUBMITTED' ? 2000 : false,
    });

export const useMissing = (query: Parameters<typeof listMissing>[0]) =>
    useQuery({
        queryKey: [...ideasKey, 'terms', query],
        queryFn: () => listMissing(query),
        placeholderData: keepPreviousData,
    });
