import type { Vector3 } from 'three';

/** What a map says about its ground, in metres. */
export type Place = {
    /** `face` turns the body, `yaw` the camera behind it. */
    spawn: { x: number; z: number; face: number; yaw: number };
    edge: { x0: number; x1: number; z0: number; z1: number };
    boxes: readonly (readonly [
        x0: number,
        x1: number,
        z0: number,
        z1: number,
        height: number,
    ])[];
    circles: readonly (readonly [x: number, z: number, radius: number])[];
    groundAt(x: number, z: number): number;
};

/** Radius of the walker. */
export const BODY = 0.2;

/** Pushes the walker out of anything solid, which also makes them slide along walls. */
export function collide(
    { boxes, circles, edge }: Place,
    x: number,
    z: number,
): [x: number, z: number] {
    // Leaving one thing can push into the next, so go round a few times.
    for (let pass = 0; pass < 6; pass++) {
        for (const [x0, x1, z0, z1] of boxes) {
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
    }
    return [x, z];
}

/** How far the camera can pull back before it enters a house. */
export function clearDistance(
    { boxes }: Place,
    from: Vector3,
    direction: Vector3,
    want: number,
) {
    for (let d = 0.3; d < want; d += 0.12) {
        const x = from.x + direction.x * d;
        const y = from.y + direction.y * d;
        const z = from.z + direction.z * d;
        // Balconies and shop boards stick out above head height.
        const gap = y > 1.9 ? 1 : 0.25;
        const blocked = boxes.some(
            ([x0, x1, z0, z1, height]) =>
                // The camera sees over anything lower than this.
                height > 2 &&
                y < height &&
                x > x0 - gap &&
                x < x1 + gap &&
                z > z0 - gap &&
                z < z1 + gap,
        );
        if (blocked) return Math.max(0.6, d - 0.25);
    }
    return want;
}
