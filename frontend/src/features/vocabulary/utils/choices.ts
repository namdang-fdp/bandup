import type { Direction, VocabCard } from '../api/decks';
import { plain } from './text';

export const promptOf = (card: VocabCard, direction: Direction) =>
    direction === 'EN_VI' ? card.term : card.meaningVi;
export const answerOf = (card: VocabCard, direction: Direction) =>
    direction === 'EN_VI' ? card.meaningVi : card.term;

export function shuffled<Item>(items: Item[], random: () => number) {
    const all = [...items];
    for (let i = all.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
}

const wrongAnswers = 3;

/**
 * The card and three others whose answers all read differently, or null when the deck has too few.
 * A card with the same prompt is never offered: its answer would be right too.
 */
export function optionsFor(
    card: VocabCard,
    cards: VocabCard[],
    direction: Direction,
    random = Math.random,
): VocabCard[] | null {
    const prompt = plain(promptOf(card, direction));
    const used = new Set([plain(answerOf(card, direction))]);
    const others: VocabCard[] = [];
    for (const other of shuffled(cards, random)) {
        if (others.length === wrongAnswers) break;
        const answer = plain(answerOf(other, direction));
        if (used.has(answer) || plain(promptOf(other, direction)) === prompt)
            continue;
        used.add(answer);
        others.push(other);
    }
    return others.length === wrongAnswers
        ? shuffled([card, ...others], random)
        : null;
}

/** The cards that can be asked with four options. */
export function askable(cards: VocabCard[], direction: Direction) {
    const sides = cards.map((card) => ({
        card,
        prompt: plain(promptOf(card, direction)),
        answer: plain(answerOf(card, direction)),
    }));
    return sides
        .filter((own) => {
            const answers = new Set([own.answer]);
            // Stops at the third one, so a large deck does not compare every pair.
            return sides.some(
                ({ prompt, answer }) =>
                    prompt !== own.prompt &&
                    answers.add(answer).size > wrongAnswers,
            );
        })
        .map(({ card }) => card);
}
