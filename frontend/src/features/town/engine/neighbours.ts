import type { Mood } from './sky';
import type { Use } from './walk';

export type Point = { x: number; z: number };
export type Nap = Extract<Use, { kind: 'nap' }>;

/** Metres: how near you are when somebody notices you, and how far before they forget. */
const NOTICE = 6;
const FORGET = 8;
/** Seconds. */
export const WAVE = 1.9;

/** An angle the short way round. */
export const wrap = (angle: number) =>
    Math.atan2(Math.sin(angle), Math.cos(angle));

/** What Maggie does when you come by. */
export function createMaggie(
    at: Point & { face: number },
    /** Less motion: a hand up while you are near, and nothing that moves. */
    calm = false,
) {
    let near = false;
    let turn = 0;
    /** Seconds since you came near. */
    let since = 0;
    return {
        /**
         * Leave out `you` while the player is indoors. `turn` is how far to turn from `face`,
         * `wave` for how long a hand has been up: undefined when it is down.
         */
        step(dt: number, you?: Point): { turn: number; wave?: number } {
            const [x, z] = you ? [you.x - at.x, you.z - at.z] : [0, 0];
            const far = you ? Math.hypot(x, z) : Infinity;
            since += dt;
            if (!near && far < NOTICE) [near, since] = [true, 0];
            else if (far > FORGET) near = false;
            if (calm) return { turn: 0, wave: near ? 0 : undefined };

            const want = near ? wrap(Math.atan2(x, z) - at.face) : 0;
            turn += (want - turn) * (1 - Math.exp(-6 * Math.min(dt, 0.05)));
            return { turn, wave: near && since < WAVE ? since : undefined };
        },
    };
}

/** Metres. */
const TOUCH = 1.7;
/** Seconds between two meows. */
const QUIET = 8;

/** Where the cat sleeps, and what it does when you come to see it. */
export function createCat(
    naps: readonly Nap[],
    /** Less motion: it meows, but sleeps on. */
    calm = false,
) {
    let at: Nap | undefined;
    let near = false;
    let up = 0;
    let quiet = QUIET;
    return {
        /**
         * `seen` tells whether you could be looking at a spot: the cat never comes or goes then.
         * `up` is 0 asleep and 1 wide awake, `meow` true in the one frame it starts to.
         */
        step(
            dt: number,
            mood: Mood,
            seen: (nap: Nap) => boolean,
            you?: Point,
        ): { at: Nap; near: boolean; up: number; meow: boolean } {
            const next = naps.find((nap) => nap.mood === mood)!;
            if (!at || (at !== next && !seen(at) && !seen(next))) at = next;

            const here =
                !!you && Math.hypot(you.x - at.x, you.z - at.z) < TOUCH;
            quiet += dt;
            const meow = here && !near && quiet >= QUIET;
            if (meow) quiet = 0;
            near = here;
            up += (Number(near) - up) * (1 - Math.exp(-5 * Math.min(dt, 0.05)));
            return { at, near, up: calm ? 0 : up, meow };
        },
    };
}
