import {
    useMutation,
    useQuery,
    useQueryClient,
    type UseQueryResult,
} from '@tanstack/react-query';
import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type NewCard = Schemas['VocabItemRequest'];
export type DeckName = Pick<Schemas['DeckSummaryResponse'], 'id' | 'title'>;

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;

/** The decks of the learner, newest first, for a feature that adds words to one. */
export const useDeckNames = (enabled: boolean): UseQueryResult<DeckName[]> =>
    useQuery({
        queryKey: ['vocabulary', 'decks', { size: 50 }, 'names'],
        queryFn: () =>
            apiClient
                .get<{ data: DeckName[] }>('/decks', { params: { size: 50 } })
                .then(unwrap),
        enabled,
    });

/** Adds cards to a deck, or to a new one with this title. Gives the deck back. */
export function useSaveCards() {
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: async ({
            deck,
            title,
            items,
        }: {
            deck?: DeckName;
            title: string;
            items: NewCard[];
        }): Promise<DeckName> => {
            if (!deck)
                return apiClient
                    .post<{ data: DeckName }>('/decks', { title, items })
                    .then(unwrap);
            await apiClient.post(
                `/decks/${encodeURIComponent(deck.id)}/items`,
                { items },
            );
            return deck;
        },
        onSuccess: () =>
            queries.invalidateQueries({ queryKey: ['vocabulary'] }),
    });
}
