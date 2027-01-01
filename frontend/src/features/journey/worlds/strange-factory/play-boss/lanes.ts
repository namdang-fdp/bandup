/** Three belts, and the boxes that come down on them. A lamp tells where, two seconds before. */
import type { Input } from '@/features/town/engine/player';
import type { Lane } from './data';
import { BELT, LANES, YOU_Z } from './map';

export const WARN = 2;
/** Metres a second. */
const FAST = 8;
/** So near is a hit, and so high you are over it. */
const NEAR = 0.6;
const HIGH = 0.34;

export type Box = {
    id: number;
    lane: Lane;
    warn: number;
    z: number;
    hit: boolean;
};

export function createLanes(
    hears: { hit: () => void; hops: () => void; comes: () => void },
    random: () => number,
) {
    let lane: Lane = 1;
    let x = LANES[1];
    let before = 0;
    let boxes: Box[] = [];
    let next = Infinity;
    let every = Infinity;
    let count = 0;
    let dizzy = 0;
    let calm = false;

    return {
        get lane() {
            return lane;
        },
        get x() {
            return x;
        },
        get boxes(): readonly Box[] {
            return boxes;
        },
        get dizzy() {
            return dizzy;
        },
        /** The lamps at the top of the belts. */
        lit: (at: Lane) => boxes.some((box) => box.lane === at && box.warn > 0),
        slow(on: boolean) {
            calm = on;
        },
        /** One box after the other, or none at all. */
        rain(seconds?: number, first = seconds) {
            every = seconds ?? Infinity;
            next = first ?? Infinity;
            if (!seconds) boxes = [];
        },
        /** One box, on the belt that you are on. */
        send(at: Lane = lane) {
            boxes.push({
                id: count++,
                lane: at,
                warn: WARN * (calm ? 1.6 : 1),
                z: BELT.z0,
                hit: false,
            });
            hears.comes();
        },
        middle() {
            lane = 1;
        },
        step(keys: Pick<Input, 'x'>, air: number, dt: number, still = false) {
            dizzy = Math.max(0, dizzy - dt);
            if (!still && keys.x && keys.x !== before) {
                const to = Math.max(0, Math.min(2, lane + keys.x)) as Lane;
                if (to !== lane) hears.hops();
                lane = to;
            }
            before = keys.x;
            x += (LANES[lane] - x) * Math.min(1, dt * 11);
            if (still) return;
            next -= dt;
            if (next <= 0) {
                next = every * (calm ? 1.6 : 1);
                // Mostly where you are: standing still is no way out
                this.send(
                    random() < 0.6 ? lane : (Math.floor(random() * 3) as Lane),
                );
            }
            boxes = boxes.filter((box) => {
                if (box.warn > 0) {
                    box.warn -= dt;
                    return true;
                }
                box.z += FAST * dt;
                if (
                    !box.hit &&
                    box.lane === lane &&
                    Math.abs(box.z - YOU_Z) < NEAR &&
                    air < HIGH &&
                    Math.abs(x - LANES[lane]) < 1.6
                ) {
                    box.hit = true;
                    dizzy = 1;
                    hears.hit();
                }
                return box.z < BELT.z1 + 1;
            });
        },
    };
}
export type Lanes = ReturnType<typeof createLanes>;
