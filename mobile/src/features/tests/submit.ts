import type { SaveState } from './drafts';
import { sameAnswer, type Answer } from './questions';

/** How long after the deadline the server still takes answers that were on their way. */
export const graceMs = 30_000;

/**
 * Where an attempt stands once its time may be up.
 *
 * - `open`: there is time left, or no limit
 * - `ending`: handed in by itself as soon as everything has been sent
 * - `lost`: too late, and some answers never arrived. The learner sees which before it is handed in
 * - `stored`: it was opened after its time. The learner hands in what the server has
 */
export function phaseOf({
    pastDeadline,
    pastGrace,
    openedLate,
    state,
    unsent,
    stored,
}: {
    pastDeadline: boolean;
    pastGrace: boolean;
    openedLate: boolean;
    state: SaveState;
    /** What the server may not have. */
    unsent: ReadonlyMap<string, Answer>;
    /** What it surely has. */
    stored: ReadonlyMap<string, Answer>;
}) {
    // The clock of the server decides, also when the one here runs behind.
    const late = pastGrace || state === 'expired';
    // A flag that did not arrive costs nothing.
    const missed = [...unsent]
        .filter(([id, answer]) => !sameAnswer(answer, stored.get(id)))
        .map(([id]) => id);
    const phase =
        late && missed.length
            ? ('lost' as const)
            : !pastDeadline && !late
              ? ('open' as const)
              : openedLate
                ? ('stored' as const)
                : ('ending' as const);
    return { phase, late, missed };
}

/** Some answers did not arrive, and the server only grades what it has. */
export class Unsent extends Error {}

/** Hands an attempt in, but never without an answer that could still be sent. */
export async function handIn<Result>({
    late,
    flush,
    submit,
}: {
    /** Too late to send anything, so only what the server has can be handed in. */
    late: boolean;
    flush: () => Promise<boolean>;
    submit: () => Promise<Result>;
}) {
    if (!late && !(await flush())) throw new Unsent();
    return submit();
}
