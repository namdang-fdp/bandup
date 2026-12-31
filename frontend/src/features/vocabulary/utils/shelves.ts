import { topics, type TestTopic } from '@/lib/exam/exam-structure';
import type { DeckSummary, SharedDeckSummary } from '../api/decks';

type Placed = Pick<SharedDeckSummary, 'shelf' | 'kind'>;
export type Group = NonNullable<Placed['shelf'] | Placed['kind']>;

/** What a learner comes for, and the groups of decks it has, both in the order of the page. */
export const goals = {
    BEGINNER: [
        'BEGINNER_PEOPLE',
        'BEGINNER_FOOD',
        'BEGINNER_HOME',
        'BEGINNER_DAILY',
        'BEGINNER_OUTSIDE',
        'BEGINNER_LEISURE',
    ],
    WORK: [
        'WORK_OFFICE',
        'WORK_HIRING',
        'WORK_BUSINESS',
        'WORK_MONEY',
        'WORK_SERVICE',
        'WORK_TRADES',
    ],
    EXAM: ['EXAM_WRITING', 'EXAM_ACADEMIC', 'EXAM_PHRASES', 'EXAM_TOPICS'],
    B1: ['B1_TOPICS'],
    BOOKS: ['READING', 'COLLOCATION', 'PARAPHRASE', 'SPELLING'],
    OTHER: [],
} satisfies Record<string, Group[]>;
export type Goal = keyof typeof goals;
export const goalNames = Object.keys(goals) as Goal[];
export const groupsOf = (goal: Goal): Group[] => goals[goal];

/** The words of a book have a kind, what is made for the library has a shelf. */
export const groupOf = ({ shelf, kind }: Placed) => shelf ?? kind;

/** A group this page does not know yet is among the other decks. */
export const goalOf = (deck: Placed): Goal => {
    const group = groupOf(deck);
    return (
        goalNames.find((goal) => group && groupsOf(goal).includes(group)) ??
        'OTHER'
    );
};

/** The levels some of these decks have, the easiest first. */
export const levelsOf = (decks: Pick<SharedDeckSummary, 'level'>[]) =>
    (['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const).filter((level) =>
        decks.some((deck) => deck.level === level),
    );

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
