/** The guard: what it does now, and what it notices. */
export type Phase =
    /** Its back to you. */
    | 'preen'
    /** Crest up: it is about to look. */
    | 'alert'
    | 'look'
    /** Does not look away by itself. */
    | 'stare'
    /** It listens to a noise somewhere else. */
    | 'lured'
    | 'eat';
export type Guard = {
    phase: Phase;
    left: number;
    /** It has seen you in this look. */ seen: boolean;
};
export const TIMES = {
    alert: 1,
    look: 2,
    lured: 7,
    startled: 0.45,
    again: 3,
    eat: 25,
} as const;
/** As many feathers as the crest has. */
export const MOST = 3;
export const calm = (random: () => number): Guard => ({
    phase: 'preen',
    left: 4 + random() * 2,
    seen: false,
});

/** One moment. `exposed`: it could see you. Gives back whether it has just noticed you. */
export function watch(
    now: Guard,
    exposed: boolean,
    dt: number,
    random: () => number,
): { guard: Guard; spotted: boolean } {
    let guard = { ...now, left: now.left - dt };
    const sees = guard.phase === 'look' || guard.phase === 'stare';
    const spotted = sees && exposed && !guard.seen;
    if (spotted)
        guard = {
            ...guard,
            seen: true,
            left: guard.phase === 'stare' ? TIMES.again : guard.left,
        };
    if (guard.left > 0) return { guard, spotted };
    switch (guard.phase) {
        case 'preen':
            return {
                guard: { phase: 'alert', left: TIMES.alert, seen: false },
                spotted,
            };
        case 'alert':
            return {
                guard: { phase: 'look', left: TIMES.look, seen: false },
                spotted,
            };
        case 'stare':
            return { guard: { phase: 'stare', left: 0, seen: false }, spotted };
        default:
            return { guard: calm(random), spotted };
    }
}
/** A tin, leaves, a duck: it turns round at once. */
export const hear = (guard: Guard): Guard =>
    guard.phase === 'look' || guard.phase === 'alert' || guard.phase === 'stare'
        ? guard
        : { phase: 'alert', left: TIMES.startled, seen: false };
export const lure = (long: number = TIMES.lured): Guard => ({
    phase: 'lured',
    left: long,
    seen: false,
});
export const stare = (): Guard => ({ phase: 'stare', left: 0, seen: false });
