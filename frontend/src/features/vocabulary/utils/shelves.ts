import { topics, type TestTopic } from '@/lib/exam/exam-structure';
import type { DeckSummary, SharedDeckSummary } from '../api/decks';

/** Every kind without a shelf of its own is on the last one. */
export const shelves = [
    'READING',
    'COLLOCATION',
    'PARAPHRASE',
    'OTHER',
] as const;
export type ShelfName = (typeof shelves)[number];

export const shelfOf = ({ kind }: Pick<SharedDeckSummary, 'kind'>): ShelfName =>
    shelves.find((shelf) => shelf === kind) ?? 'OTHER';

/** Nobody needs a copy of their own deck, so in the library it counts as saved. */
export function withOwn(shared: SharedDeckSummary[], mine: DeckSummary[]) {
    const own = new Set(mine.map(({ id }) => id));
    return shared.map((deck) =>
        own.has(deck.id) ? { ...deck, savedDeckId: deck.id } : deck,
    );
}

/** The decks I have started and do not know yet, the last one I studied first. */
export const studying = (mine: DeckSummary[]) =>
    lastStudied(mine).filter((deck) => deck.knownCount < deck.itemCount);

const lastStudied = (mine: DeckSummary[]) =>
    mine
        .filter((deck) => deck.lastStudiedAt)
        .toSorted(
            (a, b) =>
                Date.parse(b.lastStudiedAt!) - Date.parse(a.lastStudiedAt!),
        );

export type Suggestion =
    | { from: 'MINE'; deck: DeckSummary; started: boolean }
    | { from: 'LIBRARY'; deck: SharedDeckSummary; topic?: TestTopic };

/** What to study now, the best first. Both lists are newest first. */
export function suggestions(
    mine: DeckSummary[],
    shared: SharedDeckSummary[],
): Suggestion[] {
    const topic = lastStudied(mine)[0]?.topic;
    const unsaved = shared.filter((deck) => !deck.savedDeckId);
    // Two decks about "another topic" need not have anything in common.
    const alike = (deck: SharedDeckSummary) =>
        !!topic && topic !== 'OTHER' && deck.topic === topic;
    return [
        ...studying(mine).map(
            (deck) => ({ from: 'MINE', deck, started: true }) as const,
        ),
        ...unsaved
            .filter(alike)
            .map((deck) => ({ from: 'LIBRARY', deck, topic: topic! }) as const),
        ...mine
            .filter((deck) => !deck.lastStudiedAt && deck.itemCount)
            .map((deck) => ({ from: 'MINE', deck, started: false }) as const),
        ...unsaved
            .filter((deck) => !alike(deck))
            .map((deck) => ({ from: 'LIBRARY', deck }) as const),
    ];
}

/** The topics some of these decks have, in the usual order. */
export const topicsOf = (decks: Pick<SharedDeckSummary, 'topic'>[]) =>
    topics.filter((topic) => decks.some((deck) => deck.topic === topic));
