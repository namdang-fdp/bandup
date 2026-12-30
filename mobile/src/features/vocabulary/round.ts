import type { VocabCard } from './api';

export type RoundState = {
    /** Every card of the round, in the first order. */
    all: string[];
    /** Those still to answer, the current one first. */
    queue: string[];
    step: number;
    /** Answered wrong at least once. */
    missed: string[];
};
export const startRound = (cards: VocabCard[]): RoundState => {
    const all = cards.map(({ id }) => id);
    return { all, queue: all, step: 0, missed: [] };
};

/** A card that was answered wrong comes back at the end, until it is right once. */
export function answered(now: RoundState, id: string, right: boolean) {
    const rest = now.queue.filter((other) => other !== id);
    return {
        ...now,
        queue: right ? rest : [...rest, id],
        step: now.step + 1,
        missed:
            right || now.missed.includes(id) ? now.missed : [...now.missed, id],
    };
}

/** What the screen shows of a round. A card that was deleted meanwhile drops out. */
export function viewRound(
    { all, queue, step, missed }: RoundState,
    cards: VocabCard[],
) {
    const byId = new Map(cards.map((card) => [card.id, card]));
    const here = (ids: string[]) =>
        ids.map((id) => byId.get(id)).filter((card) => card !== undefined);
    const open = here(queue);
    const total = here(all).length;
    return {
        /** Undefined once the round is over. */
        card: open[0] as VocabCard | undefined,
        /** Tells one question from the next, also when the same card comes twice in a row. */
        step,
        total,
        done: total - open.length,
        missed: here(missed),
    };
}
