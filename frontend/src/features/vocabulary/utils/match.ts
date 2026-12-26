import type { VocabCard } from '../api/decks';
import { shuffled } from './choices';
import { plain } from './text';

/** Always the same, so that two games can be compared. */
export const pairCount = 8;

/** The first cards that all differ in both word and meaning, so that every tile has one partner. */
export function distinct(cards: VocabCard[]) {
    const terms = new Set<string>();
    const meanings = new Set<string>();
    const found: VocabCard[] = [];
    for (const card of cards) {
        if (found.length === pairCount) break;
        const [term, meaning] = [plain(card.term), plain(card.meaningVi)];
        if (terms.has(term) || meanings.has(meaning)) continue;
        terms.add(term);
        meanings.add(meaning);
        found.push(card);
    }
    return found;
}

/** Cards that were not played yet come first. Give it a deck in which `distinct` finds enough. */
export function pickPairs(
    cards: VocabCard[],
    played: Set<string>,
    random = Math.random,
) {
    const mixed = shuffled(cards, random).toSorted(
        (a, b) => Number(played.has(a.id)) - Number(played.has(b.id)),
    );
    const found = distinct(mixed);
    // In another order the same deck can give fewer.
    return found.length === pairCount ? found : distinct(cards);
}

export type Tile = { card: VocabCard; side: 'term' | 'meaningVi' };

export const tilesFor = (pairs: VocabCard[], random = Math.random) =>
    shuffled(
        pairs.flatMap((card): Tile[] => [
            { card, side: 'term' },
            { card, side: 'meaningVi' },
        ]),
        random,
    );
