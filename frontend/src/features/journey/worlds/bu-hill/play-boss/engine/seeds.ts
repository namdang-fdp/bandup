/** Sunflower seeds that fall where a shadow grows. Knows nothing of drawing. */
import type { Spot } from '../../../../street/logic/spot';
import { TERRACE } from '../data/map';

export type Seed = Spot & {
    r: number;
    time: number;
    /** Seconds from the first shadow to the ground. */ warn: number;
    n: number;
};
/** Seconds without another hit. */
const SAFE = 1.6;
/** Seconds a seed lies there. */
const LIES = 0.5;
export type Level = {
    seconds: number;
    every: number;
    warn: number;
    many: number;
};
/** Slow at first, and slower for somebody who has lost. */
export const levelOf = (nth: number, lost: number): Level => ({
    seconds: 6.5,
    every: (nth === 0 ? 1.5 : 1.25) + Math.min(2, lost) * 0.25,
    warn: (nth === 0 ? 1.9 : 1.55) + Math.min(2, lost) * 0.25,
    many: nth === 0 ? 2 : 3,
});

export function createSeeds(
    random: () => number,
    hit: () => void,
    lands: (at: Spot) => void,
) {
    let list: Seed[] = [];
    let level: Level | undefined;
    let time = 0;
    let next = 0;
    let safe = 0;
    let n = 0;
    const clamp = (value: number, low: number, high: number) =>
        Math.max(low, Math.min(high, value));
    function drop(at: Spot, warn: number) {
        list.push({
            x: clamp(at.x, TERRACE.x0 + 0.8, TERRACE.x1 - 0.8),
            z: clamp(at.z, TERRACE.z0 + 1, TERRACE.z1 - 0.8),
            r: 0.95,
            time: 0,
            warn,
            n: n++,
        });
    }
    return {
        get list(): readonly Seed[] {
            return list;
        },
        get falls() {
            return !!level || list.length > 0;
        },
        start(to: Level) {
            level = to;
            time = 0;
            next = 0.6;
        },
        stop() {
            level = undefined;
            list = [];
        },
        step(you: Spot, dt: number) {
            safe = Math.max(0, safe - dt);
            if (level) {
                time += dt;
                next -= dt;
                if (next <= 0 && time < level.seconds - level.warn) {
                    next = level.every;
                    // One where you stand, the others beside it in a row: one side stays free.
                    const side = random() < 0.5 ? -1 : 1;
                    const a = random() * Math.PI;
                    drop(you, level.warn);
                    for (let i = 1; i < level.many; i++)
                        drop(
                            {
                                x: you.x + Math.cos(a) * side * i * 2,
                                z: you.z + Math.sin(a) * side * i * 2,
                            },
                            level.warn + i * 0.12,
                        );
                }
                if (time >= level.seconds) level = undefined;
            }
            for (const seed of list) {
                const before = seed.time;
                seed.time += dt;
                if (before >= seed.warn || seed.time < seed.warn) continue;
                lands(seed);
                if (safe || Math.hypot(you.x - seed.x, you.z - seed.z) > seed.r)
                    continue;
                safe = SAFE;
                hit();
            }
            list = list.filter((seed) => seed.time < seed.warn + LIES);
        },
    };
}
