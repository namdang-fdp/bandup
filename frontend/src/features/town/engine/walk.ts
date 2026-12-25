import type { Vector3 } from 'three';
import type { Mood } from './sky';

/** With a `bottom` it hangs overhead: walkers pass below, the camera goes round. */
export type Box = readonly [
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    top: number,
    bottom?: number,
];
export type Circle = readonly [x: number, z: number, radius: number];

export type PlaceName = 'alley' | 'cafe';
/** Where you start: `face` turns the body, `yaw` the camera behind it. */
export type Arrival = { x: number; z: number; face: number; yaw: number };

/** The walls of a room, seen from above: the front is towards +z, the right towards +x. */
export type Side = 'front' | 'back' | 'left' | 'right';
export type Room = {
    x0: number;
    x1: number;
    z0: number;
    z1: number;
    /** How high the camera may go. */
    top: number;
};

/** A spot made for something. `face` is where you look from there. */
export type Use = { x: number; z: number; face: number } & (
    | { kind: 'seat'; height: number }
    | { kind: 'door'; to: PlaceName }
    /** Kept free for a neighbour, or for working behind the counter. */
    | {
          kind: 'stand';
          name: 'maggie' | 'coBa' | 'order' | 'brew' | 'sink' | 'serve';
      }
    /** Where the cat sleeps at this time of day. `height` is counted from the road. */
    | { kind: 'nap'; mood: Mood; height: number }
    /** Something you hear from here. */
    | { kind: 'sound'; name: 'radio' | 'well' }
    /** A square on the ground that plays `note` when stepped on. */
    | { kind: 'tile'; note: number }
);

type Spot = readonly [x: number, z: number];
/** Where a guest walks, always in straight lines, and where you work for them. */
export type Bar = {
    /** Behind the door, out of sight. */
    door: Spot;
    entry: Spot;
    till: Spot;
    /** The way round the stools. */
    aisle: Spot;
    /** Where they get their drink. */
    pickup: Spot;
    /** For you. */
    brew: Spot;
    serve: Spot;
    /** The board on the wall. */
    menu: Spot;
    /** Standing here means you are at work. */
    behind: { x0: number; x1: number; z0: number; z1: number };
};

/** What a map says about its ground, in metres. */
export type Place = {
    spawn: Arrival;
    /** Where the door leads you, when that is not `spawn`. */
    arrive?: Arrival;
    /** The last resort: walls should stop you long before it. */
    edge: { x0: number; x1: number; z0: number; z1: number };
    boxes: readonly Box[];
    circles: readonly Circle[];
    /** Where there is ground; `top` is how high you stand. */
    floors: readonly Box[];
    uses: readonly Use[];
    groundAt(x: number, z: number): number;
    /** Indoors: the camera may step out through the walls, which are then hidden. */
    room?: Room;
    /** Where guests come to order. */
    bar?: Bar;
};

/** Radius of the walker. */
export const BODY = 0.2;
/** Room around the camera: less than the walker, or a wall you brush past would block it. */
export const LENS = 0.15;
/** How far out of a room the camera may step. */
export const OUT = 1.5;

/** Pushes the walker out of anything solid, which also makes them slide along walls. */
export function collide(
    { boxes, circles, edge }: Place,
    x: number,
    z: number,
): [x: number, z: number] {
    // Leaving one thing can push into the next, so go round a few times.
    for (let pass = 0; pass < 6; pass++) {
        const [startX, startZ] = [x, z];
        for (const [x0, x1, z0, z1, , bottom] of boxes) {
            if (bottom) continue;
            const left = x - x0 + BODY;
            const right = x1 + BODY - x;
            const back = z - z0 + BODY;
            const front = z1 + BODY - z;
            const least = Math.min(left, right, back, front);
            if (least <= 0) continue;
            if (least === left) x -= left;
            else if (least === right) x += right;
            else if (least === back) z -= back;
            else z += front;
        }
        for (const [cx, cz, radius] of circles) {
            const [dx, dz] = [x - cx, z - cz];
            const away = Math.hypot(dx, dz);
            const least = radius + BODY;
            if (away >= least) continue;
            x = cx + (away ? dx / away : 1) * least;
            z = cz + (away ? dz / away : 0) * least;
        }
        x = Math.min(edge.x1, Math.max(edge.x0, x));
        z = Math.min(edge.z1, Math.max(edge.z0, z));
        // Nothing pushed, so nothing will: most steps are in the open.
        if (x === startX && z === startZ) break;
    }
    return [x, z];
}

/** What can be used from here: a door right in front of you, or else the nearest seat. */
export function nearby({ uses }: Place, x: number, z: number) {
    const away = (use: Use) => Math.hypot(use.x - x, use.z - z);
    const nearest = (kind: Use['kind'], reach: number): Use | undefined =>
        uses
            .filter((use) => use.kind === kind && away(use) <= reach)
            .sort((a, b) => away(a) - away(b))[0];
    return nearest('door', 0.75) ?? nearest('seat', 1);
}

/** The square underfoot, by its note. */
export function tileAt({ uses }: Place, x: number, z: number) {
    for (const use of uses)
        if (
            use.kind === 'tile' &&
            Math.max(Math.abs(use.x - x), Math.abs(use.z - z)) < 0.31
        )
            return use.note;
}

/** The walls between a room and a camera at this spot. */
export function hiddenSides(
    { x0, x1, z0, z1 }: Room,
    { x, z }: { x: number; z: number },
): Record<Side, boolean> {
    return {
        front: z > z1 - 0.2,
        // Shelves and machines stand along this one, so it goes sooner.
        back: z < z0 + 0.75,
        left: x < x0 + 0.2,
        right: x > x1 - 0.2,
    };
}

/** Whether something overhead is so near the camera that it would fill the picture. */
export const tooClose = (
    [x, z]: readonly [x: number, z: number],
    camera: { x: number; z: number },
) => Math.hypot(camera.x - x, camera.z - z) < 1.6;

/** How far the camera can go from here before it touches a house, or leaves the room. */
export function clearDistance(
    { boxes, room }: Place,
    from: Vector3,
    direction: Vector3,
    want: number,
) {
    let [clear, enter, leave] = [want, 0, 0];
    /** Keeps the part of the way that is between two sides. */
    function between(at: number, by: number, low: number, high: number) {
        const a = (low - at) / by;
        const b = (high - at) / by;
        enter = Math.max(enter, Math.min(a, b));
        leave = Math.min(leave, Math.max(a, b));
    }
    if (room) {
        leave = want;
        between(from.x, direction.x, room.x0 - OUT, room.x1 + OUT);
        between(from.z, direction.z, room.z0 - OUT, room.z1 + OUT);
        between(from.y, direction.y, -Infinity, room.top - LENS);
        return leave;
    }
    for (const [x0, x1, z0, z1, top, bottom = -Infinity] of boxes) {
        // The camera sees over anything lower than this.
        if (top <= 2) continue;
        enter = 0;
        leave = clear;
        between(from.x, direction.x, x0 - LENS, x1 + LENS);
        between(from.z, direction.z, z0 - LENS, z1 + LENS);
        between(from.y, direction.y, bottom - LENS, top);
        if (enter < leave) clear = enter;
    }
    return clear;
}
