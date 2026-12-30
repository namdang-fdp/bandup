import type { DeckSummary, Direction, Today } from './api';
import { nextDeck } from './shelves';

export type NextStep =
    | { kind: 'review'; direction: Direction; count: number }
    | { kind: 'deck'; deck: DeckSummary }
    /** Nothing of their own yet, or everything known. */
    | { kind: 'library' };

/** What the one large button of the first page opens: words that are due, then a deck. */
export function nextStep(today: Today[], decks: DeckSummary[]): NextStep {
    const due = today.find(({ dueCount }) => dueCount > 0);
    if (due)
        return {
            kind: 'review',
            direction: due.direction,
            count: today.reduce((sum, { dueCount }) => sum + dueCount, 0),
        };
    const deck = nextDeck(decks);
    return deck ? { kind: 'deck', deck } : { kind: 'library' };
}
