import type { components } from '~/lib/api/schema';
import { http } from '~/lib/api/client';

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
export type Today = Schemas['ReviewTodayResponse'];
/** A word that is due, with the deck its answer goes to. */
export type DueWord = Schemas['DueWordResponse'];

const at = (deck: string, item?: string) =>
    `/decks/${encodeURIComponent(deck)}${item === undefined ? '' : `/items/${encodeURIComponent(item)}`}`;
const shared = (id: string) => `/shared-decks/${encodeURIComponent(id)}`;

/** Newest first. */
export const listDecks = () => http.list<DeckSummary>('/decks', { size: 100 });
export const listSharedDecks = () =>
    http.list<SharedDeckSummary>('/shared-decks', { size: 100 });

export const getDeck = (id: string) => http.get<Deck>(at(id));
export const createDeck = (body: SaveDeck) =>
    http.write<Deck>('POST', '/decks', body);
/** Replaces them all: a description or topic left out is erased. */
export const updateDeck = (id: string, body: SaveDeck) =>
    http.write<Deck>('PUT', at(id), body);
export const deleteDeck = (id: string) => http.write('DELETE', at(id));

export const addCards = (id: string, items: SaveCard[]) =>
    http.write<VocabCard[]>('POST', `${at(id)}/items`, { items });
/** Replaces the whole card: a field left out is erased. */
export const updateCard = (deck: string, id: string, body: SaveCard) =>
    http.write<VocabCard>('PUT', at(deck, id), body);
export const deleteCard = (deck: string, id: string) =>
    http.write('DELETE', at(deck, id));

/** At most 100, in the order they were given. Safe to send again: `answerId` counts once. */
export const sendAnswers = (id: string, reviews: Answer[]) =>
    http.write<VocabCard[]>(
        'POST',
        `${at(id)}/reviews`,
        { reviews },
        { timeoutMs: 30_000 },
    );
/** Answers with the best time on this deck, which may be an older one. */
export const saveMatchRecord = (id: string, ms: number) =>
    http.write<{ bestMs: number }>('PUT', `${at(id)}/match-record`, { ms });

export const getSharedDeck = (id: string) => http.get<SharedDeck>(shared(id));
/** Every call makes one more deck. */
export const copySharedDeck = (id: string) =>
    http.write<Deck>('POST', `${shared(id)}/copy`);

/** English first, then Vietnamese. */
export const getToday = () => http.get<Today[]>('/reviews/today');
/** At most 20, in the order to ask them. */
export const getDue = (direction: Direction) =>
    http.get<DueWord[]>('/reviews/due', { query: { direction } });
