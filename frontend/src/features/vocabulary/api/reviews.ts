import { apiClient } from '@/lib/api/client';
import type { components, paths } from '@/lib/api/schema';
import type { Direction } from './decks';

type Schemas = components['schemas'];
export type Today = Schemas['ReviewTodayResponse'];
/** A word that is due, with the deck its answer goes to. */
export type DueWord = Schemas['DueWordResponse'];
export type Word = Schemas['WordResponse'];
export type WordQuery = NonNullable<
    paths['/api/v1/reviews/words']['get']['parameters']['query']
>;

/** English first, then Vietnamese. */
export const getToday = () =>
    apiClient
        .get<{ data: Today[] }>('/reviews/today')
        .then(({ data }) => data.data);

/** At most 20, in the order to ask them. */
export const getDue = (direction: Direction) =>
    apiClient
        .get<{ data: DueWord[] }>('/reviews/due', { params: { direction } })
        .then(({ data }) => data.data);

/** Newest first. */
export const listWords = (params: WordQuery) =>
    apiClient
        .get<{ data: Word[]; meta: { total: number } }>('/reviews/words', {
            params,
        })
        .then(({ data }) => data);
