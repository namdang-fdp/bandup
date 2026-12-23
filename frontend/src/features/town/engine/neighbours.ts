export type Point = { x: number; z: number };

/** Metres: how near you are when somebody notices you, and how far before they forget. */
const NOTICE = 6;
const FORGET = 8;
/** Seconds. */
export const WAVE = 1.9;

/** An angle the short way round. */
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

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
