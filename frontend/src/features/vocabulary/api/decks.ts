import type { AxiosResponse } from 'axios';
import { apiClient } from '@/lib/api/client';
import { sendToStorage } from '@/lib/api/storage';
import type { components, paths } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type Deck = Schemas['DeckResponse'];
export type DeckSummary = Schemas['DeckSummaryResponse'];
export type SharedDeck = Schemas['SharedDeckResponse'];
export type SharedDeckSummary = Schemas['SharedDeckSummaryResponse'];
/** One card of a deck. */
export type VocabCard = Schemas['VocabItemResponse'];
export type SaveCard = Schemas['VocabItemRequest'];
export type SaveDeck = Schemas['UpdateDeckRequest'];
export type Answer = Schemas['ReviewRequest'];
export type Direction = Answer['direction'];
export type DeckFilter = NonNullable<
    paths['/api/v1/decks']['get']['parameters']['query']
>;
export type SharedWord = Schemas['SharedWordResponse'];
export type SharedDeckFilter = NonNullable<
    paths['/api/v1/shared-decks']['get']['parameters']['query']
>;

const unwrap = <T>({ data }: AxiosResponse<{ data: T }>) => data.data;
const at = (deck: string, item?: string) =>
    `/decks/${encodeURIComponent(deck)}${item === undefined ? '' : `/items/${encodeURIComponent(item)}`}`;

/** Newest first. */
export const listDecks = (params: DeckFilter) =>
    apiClient
        .get<{ data: DeckSummary[]; meta: { total: number } }>('/decks', {
            params,
        })
        .then(({ data }) => data);

export const getDeck = (id: string) =>
    apiClient.get<{ data: Deck }>(at(id)).then(unwrap);

export const createDeck = (body: SaveDeck) =>
    apiClient.post<{ data: Deck }>('/decks', body).then(unwrap);

/** Replaces them all: a description or topic left out is erased. */
export const updateDeck = (id: string, body: SaveDeck) =>
    apiClient.put<{ data: Deck }>(at(id), body).then(unwrap);

/** Sends the file straight to storage, then puts it on the deck. */
export async function saveDeckPicture(id: string, file: File) {
    const upload = await apiClient
        .post<{ data: Schemas['DeckCoverUploadResponse'] }>('/decks/uploads', {
            contentType: file.type,
        })
        .then(unwrap);
    await sendToStorage(upload, file);
    await apiClient.put(`${at(id)}/cover`, { uploadKey: upload.key });
}

export const deleteDeckPicture = (id: string) =>
    apiClient.delete(`${at(id)}/cover`);

export const deleteDeck = (id: string) => apiClient.delete(at(id));

export const addCards = (id: string, items: SaveCard[]) =>
    apiClient
        .post<{ data: VocabCard[] }>(`${at(id)}/items`, { items })
        .then(unwrap);

/** Replaces the whole card: a field left out is erased. */
export const updateCard = (deck: string, id: string, body: SaveCard) =>
    apiClient.put<{ data: VocabCard }>(at(deck, id), body).then(unwrap);

export const deleteCard = (deck: string, id: string) =>
    apiClient.delete(at(deck, id));

/** At most 100, in the order they were given. Safe to send again: `answerId` counts once. */
export const sendAnswers = (id: string, reviews: Answer[]) =>
    apiClient
        .post<{ data: VocabCard[] }>(
            `${at(id)}/reviews`,
            { reviews },
            { timeout: 30_000 },
        )
        .then(unwrap);

/** Answers with the best time on this deck, which may be an older one. */
export const saveMatchRecord = (id: string, ms: number) =>
    apiClient
        .put<{ data: { bestMs: number } }>(`${at(id)}/match-record`, { ms })
        .then(unwrap);

const shared = (id: string) => `/shared-decks/${encodeURIComponent(id)}`;

/** Newest first. */
export const listSharedDecks = (params: SharedDeckFilter) =>
    apiClient
        .get<{ data: SharedDeckSummary[]; meta: { total: number } }>(
            '/shared-decks',
            { params },
        )
        .then(({ data }) => data);

/** At most 20 words with this in them, the closest first. */
export const findSharedWords = (query: string) =>
    apiClient
        .get<{ data: SharedWord[] }>('/shared-decks/words', {
            params: { query },
        })
        .then(unwrap);

export const getSharedDeck = (id: string) =>
    apiClient.get<{ data: SharedDeck }>(shared(id)).then(unwrap);

/** Every call makes one more deck. */
export const copySharedDeck = (id: string) =>
    apiClient.post<{ data: Deck }>(`${shared(id)}/copy`).then(unwrap);

/** Takes my own deck out of the library. */
export const unshareDeck = (id: string) => apiClient.delete(shared(id));
