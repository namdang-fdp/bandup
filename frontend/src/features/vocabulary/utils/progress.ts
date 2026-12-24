import type { Direction, VocabCard } from '../api/decks';
import type { PendingAnswer } from './answer-store';

export const directions: Direction[] = ['EN_VI', 'VI_EN'];

export type Status = 'new' | 'known' | 'forgotten';

const progressOf = (card: VocabCard, direction: Direction) =>
    card.reviews.find((review) => review.direction === direction);

export function statusOf(card: VocabCard, direction: Direction): Status {
    const state = progressOf(card, direction)?.state ?? 'NEW';
    if (state === 'NEW') return 'new';
    return state === 'REVIEW' ? 'known' : 'forgotten';
}

/** Counted like `knownCount` of the server. */
export function isKnown(card: VocabCard) {
    const statuses = directions.map((direction) => statusOf(card, direction));
    return statuses.includes('known') && !statuses.includes('forgotten');
}

/** The cards as they will be once the server has the answers that still wait here. */
export function withPending(
    cards: VocabCard[],
    pending: PendingAnswer[],
): VocabCard[] {
    if (!pending.length) return cards;
    const last = new Map(
        pending.map(({ answer }) => [
            `${answer.itemId}.${answer.direction}`,
            answer,
        ]),
    );
    return cards.map((card) => ({
        ...card,
        reviews: card.reviews.map((review) => {
            const answer = last.get(`${card.id}.${review.direction}`);
            return answer
                ? {
                      ...review,
                      state: answer.rating === 'AGAIN' ? 'LEARNING' : 'REVIEW',
                      lastReviewedAt: answer.answeredAt ?? null,
                  }
                : review;
        }),
    }));
}

export const roundSize = 20;

/** Forgotten cards, then new ones, then known ones that were not seen for the longest time. */
export function pickRound(
    cards: VocabCard[],
    direction: Direction,
    size = roundSize,
) {
    const rank = { forgotten: 0, new: 1, known: 2 };
    const seen = (card: VocabCard) =>
        Date.parse(progressOf(card, direction)?.lastReviewedAt ?? '') || 0;
    return cards
        .toSorted((a, b) => {
            const first = statusOf(a, direction);
            return (
                rank[first] - rank[statusOf(b, direction)] ||
                (first === 'known' ? seen(a) - seen(b) : 0)
            );
        })
        .slice(0, size);
}
