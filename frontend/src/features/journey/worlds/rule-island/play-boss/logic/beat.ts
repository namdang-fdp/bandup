/** The drums roll, and then they rest: only in the rest a word can be heard. */
export type Beat = { rolls: boolean; left: number };
export const BEAT = { rolls: 5, rests: 3.4 } as const;
export const rest = (): Beat => ({ rolls: false, left: BEAT.rests });
export function play(
    { rolls, left }: Beat,
    dt: number,
): { beat: Beat; turns: boolean } {
    const now = left - dt;
    if (now > 0) return { beat: { rolls, left: now }, turns: false };
    return {
        beat: { rolls: !rolls, left: rolls ? BEAT.rests : BEAT.rolls },
        turns: true,
    };
}

/** A pot on its way down. Its shadow grows on the floor. */
export type Pot = {
    x: number;
    z: number;
    /** Seconds until it is there. */ left: number;
    n: number;
};
export const FALLS = 1.5;
export const HITS = 0.75;
/** Seconds a pot lies there before it is gone. */
const LIES = 0.7;
export function fall(
    pots: readonly Pot[],
    you: { x: number; z: number },
    dt: number,
): { pots: Pot[]; landed: Pot[]; hit: boolean } {
    const next = pots.map((pot) => ({ ...pot, left: pot.left - dt }));
    const landed = next.filter((pot, i) => pot.left <= 0 && pots[i].left > 0);
    return {
        pots: next.filter(({ left }) => left > -LIES),
        landed,
        hit: landed.some(({ x, z }) => Math.hypot(x - you.x, z - you.z) < HITS),
    };
}
