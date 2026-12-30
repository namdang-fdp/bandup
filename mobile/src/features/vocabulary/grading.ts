import {
    judgeCloze,
    type Cloze,
} from '../../../../frontend/src/features/vocabulary/utils/cloze';
import { judge } from '../../../../frontend/src/features/vocabulary/utils/text';
import type { NewAnswer } from './answer-queue';
import type { Direction, VocabCard } from './api';

/** A slip is remembered like a word that was barely known. */
const ratings = { right: 'GOOD', near: 'HARD', wrong: 'AGAIN' } as const;
export type TypedRating = (typeof ratings)[keyof typeof ratings];

/** `other`: another word that means the same. Not a mistake, so nothing is recorded. */
export function rateTyped(
    typed: string,
    card: VocabCard,
    cards: Pick<VocabCard, 'term' | 'meaningVi'>[],
    cloze?: Cloze,
): TypedRating | 'other' {
    const verdict = cloze
        ? judgeCloze(typed, cloze, card, cards)
        : judge(typed, card, cards);
    return verdict === 'other' ? 'other' : ratings[verdict];
}

/** Picking one of four. The card taken for the right one is noted. */
export function choiceAnswer(
    card: VocabCard,
    picked: VocabCard,
    direction: Direction,
    durationMs?: number,
): NewAnswer {
    const right = picked.id === card.id;
    return {
        itemId: card.id,
        direction,
        activity: 'CHOICE',
        rating: right ? 'GOOD' : 'AGAIN',
        confusedItemId: right ? undefined : picked.id,
        durationMs,
    };
}
