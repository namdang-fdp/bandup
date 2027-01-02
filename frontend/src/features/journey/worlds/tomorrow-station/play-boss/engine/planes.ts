/** Paper planes: a bright stripe first, then the plane along it. Draws nothing. */
import type { Spot } from '../../../../street/logic/spot';
import { MAST } from '../../place/tower';

/** Seconds the stripe is there before the plane comes. */
export const WARNING = 2;
/** Metres a second, and how far it flies. */
export const SPEED = 17;
export const LONG = 32;
/** How near it has to pass, and how high it flies. */
const WIDE = 0.62;
const HIGH = 0.34;

export type Plane = {
    n: number;
    from: Spot;
    /** One metre along its way. */
    dir: Spot;
    /** Where it ends: it does not get through the mast. */
    long: number;
    /** From 0. It flies from `WARNING` on. */
    time: number;
    spent: boolean;
};

/** How far along a way the mast stands in it. */
export function stopsAt(from: Spot, dir: Spot) {
    const along = -(from.x * dir.x + from.z * dir.z);
    const beside = Math.hypot(from.x + dir.x * along, from.z + dir.z * along);
    return along > 0 && beside < MAST + 0.25 ? along - MAST : LONG;
}

export function createPlanes() {
    let list: Plane[] = [];
    let n = 0;
    return {
        get list(): readonly Plane[] {
            return list;
        },
        clear() {
            list = [];
        },
        throw(from: Spot, to: Spot) {
            const far = Math.hypot(to.x - from.x, to.z - from.z) || 1;
            const dir = {
                x: (to.x - from.x) / far,
                z: (to.z - from.z) / far,
            };
            const long = stopsAt(from, dir);
            list.push({
                n: n++,
                from: { ...from },
                dir,
                long,
                time: 0,
                spent: false,
            });
        },
        /** True when one of them hits you. */
        step(you: Spot & { air: number }, dt: number) {
            let hit = false;
            for (const plane of list) {
                const before = (plane.time - WARNING) * SPEED;
                plane.time += dt;
                const now = (plane.time - WARNING) * SPEED;
                if (now < 0 || plane.spent) continue;
                const { from, dir } = plane;
                const [x, z] = [you.x - from.x, you.z - from.z];
                const along = x * dir.x + z * dir.z;
                const beside = Math.abs(x * dir.z - z * dir.x);
                if (
                    along > before - 0.3 &&
                    along <= now + 0.3 &&
                    along < plane.long &&
                    beside < WIDE &&
                    you.air < HIGH
                ) {
                    plane.spent = true;
                    hit = true;
                }
            }
            list = list.filter(
                ({ time, long, spent }) =>
                    !spent && (time - WARNING) * SPEED < long,
            );
            return hit;
        },
    };
}
