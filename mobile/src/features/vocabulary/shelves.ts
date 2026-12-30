import type { DeckSummary, SharedDeckSummary } from './api';

export type Topic = NonNullable<DeckSummary['topic']>;
/** In the order of the site. */
export const topics = [
    'EDUCATION',
    'ENVIRONMENT',
    'TECHNOLOGY',
    'HEALTH',
    'TRAVEL',
    'FAMILY',
    'WORK',
    'SOCIETY',
    'CULTURE',
    'SCIENCE',
    'HISTORY',
    'NATURE',
    'OTHER',
] as const satisfies Topic[];

/** Nobody needs a copy of their own deck, so in the library it counts as saved. */
export function withOwn(shared: SharedDeckSummary[], mine: DeckSummary[]) {
    const own = new Set(mine.map(({ id }) => id));
    return shared.map((deck) =>
        own.has(deck.id) ? { ...deck, savedDeckId: deck.id } : deck,
    );
}

/** The decks I have started and do not know yet, the last one I studied first. */
export const studying = (mine: DeckSummary[]) =>
    mine
        .filter(
            (deck) => deck.lastStudiedAt && deck.knownCount < deck.itemCount,
        )
        .sort(
            (a, b) =>
                Date.parse(b.lastStudiedAt!) - Date.parse(a.lastStudiedAt!),
        );

/** What to go on with: a started deck, else one that was never opened. */
export const nextDeck = (mine: DeckSummary[]) =>
    studying(mine)[0] ??
    mine.find((deck) => !deck.lastStudiedAt && deck.itemCount > 0);

/** The topics some of these decks have, in the usual order. */
export const topicsOf = (decks: Pick<DeckSummary, 'topic'>[]) =>
    topics.filter((topic) => decks.some((deck) => deck.topic === topic));
