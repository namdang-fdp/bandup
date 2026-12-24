import { useState } from 'react';
import type { Direction, VocabCard } from '../api/decks';
import { pickRound } from '../utils/progress';

/**
 * One round of up to 20 cards. A card that was answered wrong comes back at the end, until it is
 * right once. `cards` may change meanwhile: a card that was deleted drops out.
 */
export function useRound(cards: VocabCard[], direction: Direction) {
    const [all] = useState(() =>
        pickRound(cards, direction).map(({ id }) => id),
    );
    const [{ queue, step, missed }, set] = useState({
        queue: all,
        step: 0,
        missed: [] as string[],
    });
    const byId = new Map(cards.map((card) => [card.id, card]));
    const here = (ids: string[]) =>
        ids.map((id) => byId.get(id)).filter((card) => card !== undefined);
    const open = here(queue);
    const card: VocabCard | undefined = open[0];
    const total = here(all).length;

    function next(right: boolean) {
        if (!card) return;
        const { id } = card;
        set((now) => {
            const rest = now.queue.filter((other) => other !== id);
            return {
                queue: right ? rest : [...rest, id],
                step: now.step + 1,
                missed:
                    right || now.missed.includes(id)
                        ? now.missed
                        : [...now.missed, id],
            };
        });
    }
    return {
        /** Undefined once the round is over. */
        card,
        /** Tells one question from the next, also when the same card comes twice in a row. */
        step,
        total,
        done: total - open.length,
        missed: here(missed),
        next,
    };
}
export type Round = ReturnType<typeof useRound>;
