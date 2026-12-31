import { useState } from 'react';
import type { VocabCard } from '../api/decks';

/**
 * One round over the cards that `start` picks. A card that was answered wrong comes back at the end, until it is
 * right once. `cards` may change meanwhile: a card that was deleted drops out.
 */
export function useRound(cards: VocabCard[], start: () => VocabCard[]) {
    const [all] = useState(() => start().map(({ id }) => id));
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
        /** The card after this one, to get ready for it. */
        upcoming: open[1] as VocabCard | undefined,
        /** Tells one question from the next, also when the same card comes twice in a row. */
        step,
        total,
        done: total - open.length,
        missed: here(missed),
        next,
    };
}
export type Round = ReturnType<typeof useRound>;
