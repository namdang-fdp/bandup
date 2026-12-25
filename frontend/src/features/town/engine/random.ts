export type Random = (min?: number, max?: number) => number;

/** Mulberry32: neighbouring seeds give unrelated numbers. */
export function createRandom(seed: number): Random {
    let state = seed;
    return (min = 0, max = 1) => {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return min + (((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * (max - min);
    };
}
