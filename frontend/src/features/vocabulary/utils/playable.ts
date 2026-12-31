import type { Direction, VocabCard } from '../api/decks';
import { askable } from './choices';
import { clozeOf } from './cloze';
import { distinct, pairCount } from './match';
import { clean } from './text';

/** What a way to study needs besides the word and its meaning. */
export type Need =
    /** Three other cards to offer as wrong answers. */
    | 'options'
    /** An example sentence that contains the word. */
    | 'example'
    /** Eight cards that differ in both word and meaning. */
    | 'pairs'
    /** A word that is spelled as it sounds: no digits, slashes or brackets. */
    | 'letters';

/** Those whose word can be heard: from its file, or any of them with a voice of the device. */
export const audible = (cards: VocabCard[], voice: object | undefined) =>
    voice ? cards : cards.filter(({ sound }) => sound);

const spelled = /^(?=.*\p{L})[\p{L}\s'‘’ʼ`´‐‑–-]+$/u;

/** The cards that can be asked. */
export function playable(
    cards: VocabCard[],
    direction: Direction,
    need?: Need,
): VocabCard[] {
    if (need === 'options') return askable(cards, direction);
    if (need === 'example') return cards.filter(clozeOf);
    if (need === 'letters')
        return cards.filter(({ term }) => spelled.test(clean(term)));
    if (need === 'pairs')
        return distinct(cards).length === pairCount ? cards : [];
    return cards;
}
