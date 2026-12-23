import {
    DoubleSide,
    Mesh,
    MeshBasicMaterial,
    PerspectiveCamera,
    Raycaster,
    Texture,
    Vector3,
} from 'three';
import { expect, it, vi } from 'vitest';
import { createPlayer } from '@/features/town/engine/player';
import { createView } from '@/features/town/engine/view';
import { collide, hiddenSides, nearby } from '@/features/town/engine/walk';
import { toZones } from '@/features/town/kit/assemble';
import { alley, alleyMap, seenFromCafe } from '@/features/town/maps/alley';
import { cafe, cafeMap } from '@/features/town/maps/cafe';
import {
    countReached,
    explore,
    outline,
    squeezes,
    trianglesOf,
} from './map-checks';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

const all = explore(cafe);
const room = cafe.room!;

it('has no way out', () => {
    expect(all.escape).toBeUndefined();
    expect(all.spots.length).toBeGreaterThan(5_000);
});

it('reaches every seat, door and post', () => {
    expect(countReached(cafe, all.spots)).toEqual({
        seat: 9,
        door: 1,
        stand: 4,
        tile: 0,
    });
});

it('lets nobody squeeze through a gap narrower than they are', () => {
    expect(squeezes(cafe, all)).toEqual([]);
});

const posts = cafe.uses.filter(({ kind }) => kind === 'stand');
it('leaves a metre to walk behind the counter', () => {
    for (const { x, z } of posts) {
        const here = cafe.boxes.filter(([x0, x1]) => x > x0 && x < x1);
        const before = here.map(([, , z0]) => z0).filter((z0) => z0 > z);
        const behind = here.map(([, , , z1]) => z1).filter((z1) => z1 < z);
        const wide = Math.min(...before) - Math.max(...behind);
        expect(wide).toBeGreaterThanOrEqual(1);
        expect(wide).toBeLessThan(1.5);
    }
});

/** Everywhere you stay a while, looking around in steps of five degrees. */
function* views(pitches: number[]) {
    const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 90);
    for (const use of cafe.uses) {
        if (use.kind !== 'seat' && use.kind !== 'stand') continue;
        const me = { ...createPlayer(cafe), x: use.x, z: use.z };
        if (use.kind === 'seat') me.y += use.height - 0.37;
        for (const pitch of pitches)
            for (let i = 0; i < 72; i++) {
                const look = { yaw: (i * Math.PI) / 36, pitch, zoom: 5.4 };
                const far = createView().follow(camera, me, look, 1, cafe);
                yield { camera, me, far };
            }
    }
}

it('keeps the camera away from every seat and post', () => {
    let [least, checked] = [Infinity, 0];
    for (const { far } of views([-0.2, 0.1, 0.3, 0.6, 1])) {
        least = Math.min(least, far);
        checked++;
    }
    expect(checked).toBe(13 * 72 * 5);
    expect(least).toBeGreaterThan(1.2);
});

const hanging = cafeMap.flatMap((placed) => {
    if (!placed.side) return [];
    const { inked } = toZones([placed], 'Sign')[0];
    const material = new MeshBasicMaterial({ side: DoubleSide });
    return [{ side: placed.side, mesh: new Mesh(inked, material) }];
});
/** How many views have a wall, or something on it, between the camera and your head. */
function covered(hides: typeof hiddenSides) {
    const ray = new Raycaster();
    let count = 0;
    for (const { camera, me } of views([0.1, 0.3, 0.6, 1])) {
        const hidden = hides(room, camera.position);
        const way = new Vector3(me.x, me.y + 0.95, me.z).sub(camera.position);
        ray.far = way.length() - 0.25;
        ray.set(camera.position, way.normalize());
        const shown = hanging.filter(({ side }) => !hidden[side]);
        if (ray.intersectObjects(shown.map(({ mesh }) => mesh)).length) count++;
    }
    return count;
}

it('never lets a wall hide your head', () => {
    expect(covered(hiddenSides)).toBe(0);
});

it('would notice a wall that stays', () => {
    const none = { front: false, back: false, left: false, right: false };
    expect(covered(() => none)).toBeGreaterThan(100);
});

it('hangs only flat things on three walls', () => {
    const deepest = { front: 0, back: 0, left: 0, right: 0 };
    for (const placed of cafeMap)
        if (placed.side)
            for (const [x, , z] of outline(placed)) {
                const into = {
                    front: room.z1 - z,
                    back: z - room.z0,
                    left: x - room.x0,
                    right: room.x1 - x,
                }[placed.side];
                deepest[placed.side] = Math.max(deepest[placed.side], into);
            }
    const { back, ...others } = deepest;
    expect(back).toBeLessThan(0.75);
    expect(Math.max(...Object.values(others))).toBeLessThan(0.3);
});

it('has nothing of the alley inside', () => {
    const inside = alleyMap.filter(seenFromCafe).filter((placed) => {
        for (const [x, y, z] of outline(placed))
            if (
                x > room.x0 &&
                x < room.x1 &&
                z > room.z0 &&
                z < room.z1 &&
                y > 0.2 &&
                y < room.top
            )
                return true;
        return false;
    });
    expect(inside).toEqual([]);
});

it.each([
    ['alley', alley],
    ['cafe', cafe],
])('arrives well in %s', (_, place) => {
    const { x, z, yaw } = place.arrive ?? place.spawn;
    expect(collide(place, x, z)).toEqual([x, z]);
    // Pressing E again must not take you straight back.
    expect(nearby(place, x, z)).toBeUndefined();
    const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 90);
    const me = { ...createPlayer(place), x, z, y: place.groundAt(x, z) };
    const look = { yaw, pitch: 0.3, zoom: 5.4 };
    const far = createView().follow(camera, me, look, 1, place);
    expect(far).toBeGreaterThan(2);
});

it('looks out of the window from a seat', () => {
    const windows = cafeMap.flatMap((placed) =>
        placed.piece === 'side' && placed.side === 'front'
            ? (placed.options.holes ?? [])
                  .filter(({ kind }) => kind === 'window')
                  // The front is turned around, so left and right swap.
                  .map(({ x, w }) => ({ x: placed.at[0] - x, w }))
            : [],
    );
    expect(windows).toHaveLength(1);
    const [{ x, w }] = windows;
    const seats = cafe.uses.filter(
        (use) =>
            use.kind === 'seat' &&
            Math.cos(use.face) > 0.99 &&
            room.z1 - use.z < 3 &&
            Math.abs(use.x - x) < w / 2,
    );
    expect(seats.length).toBeGreaterThan(0);
});

it('stays light enough to draw', () => {
    expect(trianglesOf(cafeMap)).toBeLessThan(40_000);
});
