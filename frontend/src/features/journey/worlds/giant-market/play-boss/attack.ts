/**
 * What the blank page throws at you. It has strips, and each strip that has words on it is quiet
 * for good. Knows nothing of drawing or of the tale.
 */
import { away, type Area, type Spot } from '../../../street/logic/spot';

/** Seconds its shadow lies there before a plane comes, and how fast it is then. */
export const WARNS = 1.25;
const FAST = 11;
/** A drop of ink: first a shadow, then it falls. */
export const INK = { warns: 1.1, falls: 0.35, lies: 6, r: 0.95 };
/** Nothing takes another eraser so soon. */
const SAFE = 2.2;

export type Plane = { n: number; x: number; since: number; z: number };
export type Blot = Spot & { n: number; since: number };
export type Kind = 'planes' | 'ink';

/** The strips of the yard, from west to east. */
export const strips = ([x0, x1]: Area, count: number) =>
    Array.from({ length: count }, (_, i) => {
        const wide = (x1 - x0) / count;
        return [x0 + i * wide, x0 + (i + 1) * wide] as const;
    });

export function createAttack(
    area: Area,
    { hit, splash }: { hit: () => void; splash: (at: Spot) => void },
    random: () => number = Math.random,
) {
    const [, , z0, z1] = area;
    let kind: Kind | undefined;
    let list: (readonly [number, number])[] = [];
    /** So many strips have their words. */
    let quiet = 0;
    let planes: Plane[] = [];
    let blots: Blot[] = [];
    let next = 2;
    let safe = 0;
    let wet = 0;
    let n = 0;
    /** In the strip where you are, near you, or anywhere in another one. */
    const aim = ([a, b]: readonly [number, number], x: number) => {
        const edge = 0.5;
        const inside = x > a && x < b;
        const at = inside ? x + (random() - 0.5) * 0.9 : a + random() * (b - a);
        return Math.max(a + edge, Math.min(b - edge, at));
    };
    return {
        get kind() {
            return kind;
        },
        get planes(): readonly Plane[] {
            return planes;
        },
        get blots(): readonly Blot[] {
            return blots;
        },
        get strips(): readonly (readonly [number, number])[] {
            return list;
        },
        get quiet() {
            return quiet;
        },
        /** You are blinking: nothing can hit you. */
        get safe() {
            return safe > 0;
        },
        set safe(on: boolean) {
            safe = on ? SAFE : 0;
        },
        get wet() {
            return wet > 0;
        },
        start(what: Kind, count: number, after = 2) {
            kind = what;
            list = strips(area, count);
            quiet = 0;
            planes = [];
            blots = [];
            next = after;
            safe = wet = 0;
        },
        /** One more strip has its words. What is in the air there is gone. */
        prints() {
            const gone = list[quiet++];
            if (!gone) return;
            const on = ({ x }: { x: number }) => x < gone[0] || x > gone[1];
            planes = planes.filter(on);
            blots = blots.filter(on);
        },
        stop() {
            kind = undefined;
            planes = [];
            blots = [];
            wet = 0;
        },
        step(
            dt: number,
            you: Spot & { air: number },
            /** Somebody thinks or speaks: nothing new comes. */
            still: boolean,
        ) {
            safe = Math.max(0, safe - dt);
            wet = Math.max(0, wet - dt);
            if (!kind) return;
            planes = planes.flatMap((plane) => {
                const since = plane.since + dt;
                const z = z0 - 1.5 + Math.max(0, since - WARNS) * FAST;
                if (
                    !still &&
                    !safe &&
                    since > WARNS &&
                    Math.abs(plane.x - you.x) < 0.55 &&
                    // Between two frames it goes a third of a metre.
                    Math.abs(z - you.z) < 0.5 &&
                    you.air < 0.5
                ) {
                    safe = SAFE;
                    hit();
                    return [];
                }
                return z < z1 + 2.5 ? [{ ...plane, since, z }] : [];
            });
            blots = blots.flatMap((blot) => {
                const since = blot.since + dt;
                const down = INK.warns + INK.falls;
                if (blot.since < down && since >= down) splash(blot);
                return since < down + INK.lies ? [{ ...blot, since }] : [];
            });
            if (
                you.air < 0.1 &&
                blots.some(
                    (blot) =>
                        blot.since > INK.warns + INK.falls &&
                        away(blot, you) < INK.r,
                )
            )
                wet = 0.25;
            if (still || (next -= dt) > 0) return;
            const live = list.slice(quiet);
            if (kind === 'planes') {
                next = 3.3;
                for (const strip of live)
                    planes.push({
                        n: n++,
                        x: aim(strip, you.x),
                        since: 0,
                        z: z0 - 1.5,
                    });
            } else {
                next = 1.5;
                // Where you are, if it still rains there
                const strip =
                    live.find(([a, b]) => you.x > a && you.x < b) ??
                    live[Math.floor(random() * live.length)];
                if (!strip) return;
                blots.push({
                    n: n++,
                    x: aim(strip, you.x),
                    z: Math.max(
                        z0 + 1.4,
                        Math.min(z1 - 0.4, you.z + (random() - 0.5) * 3),
                    ),
                    since: 0,
                });
            }
        },
    };
}
export type Attack = ReturnType<typeof createAttack>;
