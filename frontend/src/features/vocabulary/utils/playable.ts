import type { Direction, VocabCard } from '../api/decks';
import { askable } from './choices';
import { clozeOf } from './cloze';
import { distinct, pairCount } from './match';

/** What a way to study needs besides the word and its meaning. */
export type Need =
    /** Three other cards to offer as wrong answers. */
    | 'options'
    /** An example sentence that contains the word. */
    | 'example'
    /** Eight cards that differ in both word and meaning. */
    | 'pairs';

/** The cards that can be asked. */
export function playable(
    cards: VocabCard[],
    direction: Direction,
    need?: Need,
): VocabCard[] {
    if (need === 'options') return askable(cards, direction);
    if (need === 'example') return cards.filter(clozeOf);
    if (need === 'pairs')
        return distinct(cards).length === pairCount ? cards : [];
    return cards;
}
