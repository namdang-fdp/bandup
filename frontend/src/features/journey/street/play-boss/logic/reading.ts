/** The Fox reads a statement aloud, and a sign comes down for every part of it. */

/** Seconds for a letter, and between two parts: measured in the Fox's recordings. */
const PACE = { letter: 0.048, pause: 0.5 };
/** How much longer everything takes when he has to read it again. */
export const SLOWLY = 1.3;
/** Seconds until he starts again by himself. */
const AGAIN = 9;

export type Reading = {
    time: number;
    slow: boolean;
};
export const begin = (slow = false): Reading => ({ time: 0, slow });

export const lengthOf = (part: string) =>
    part.length * PACE.letter + PACE.pause;
/** The part he is at. After the last one it is how many there are. */
export function partAt(parts: readonly string[], { time, slow }: Reading) {
    let left = time / (slow ? SLOWLY : 1);
    for (const [i, part] of parts.entries()) {
        left -= lengthOf(part);
        if (left < 0) return i;
    }
    return parts.length;
}
/** One moment of it. Begins again when nobody has found the part for a while. */
export function readOn(
    parts: readonly string[],
    now: Reading,
    dt: number,
): { reading: Reading; begins: boolean } {
    const time = now.time + dt;
    const all = parts.reduce((sum, part) => sum + lengthOf(part), 0);
    return time > all * (now.slow ? SLOWLY : 1) + AGAIN
        ? { reading: begin(true), begins: true }
        : { reading: { ...now, time }, begins: false };
}
