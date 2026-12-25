import {
    Box3,
    DoubleSide,
    Group,
    Mesh,
    MeshBasicMaterial,
    PerspectiveCamera,
    Raycaster,
    Texture,
    Vector3,
    type BufferGeometry,
} from 'three';
import { expect, it, vi } from 'vitest';
import { buildBody, TOM } from '@/features/town/engine/body';
import { buildGlass } from '@/features/town/engine/glass';
import { createPlayer } from '@/features/town/engine/player';
import { createView } from '@/features/town/engine/view';
import {
    collide,
    hiddenSides,
    nearby,
    OUT,
    tooClose,
} from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace, toZones } from '@/features/town/kit/assemble';
import { alley, alleyMap, seenFromCafe } from '@/features/town/maps/alley';
import { cafe, cafeMap } from '@/features/town/maps/cafe';
import {
    countReached,
    explore,
    outline,
    outside,
    solidsOf,
    squeezes,
    trianglesOf,
} from './map-checks';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

const all = explore(cafe);
const room = cafe.room!;

it('is fourteen metres by ten', () => {
    expect(room.x1 - room.x0).toBeCloseTo(14);
    expect(room.z1 - room.z0).toBeCloseTo(10);
});

it('has no way out', () => {
    expect(all.escape).toBeUndefined();
    expect(all.spots.length).toBeGreaterThan(5_000);
});

it('reaches every seat, door and post', () => {
    expect(countReached(cafe, all.spots)).toEqual({
        seat: 15,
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
    expect(checked).toBe(19 * 72 * 5);
    expect(least).toBeGreaterThan(1.2);
});

const material = new MeshBasicMaterial({ side: DoubleSide });
const solid = (placed: Placed) =>
    new Mesh(toZones([placed], 'Sign')[0].inked, material);
/** Whether it stands between the camera and something. */
function blocks(mesh: Mesh, from: Vector3, to: Vector3) {
    if (!mesh.geometry.hasAttribute('position')) return false;
    const way = to.clone().sub(from);
    // Stops short of the thing itself
    const ray = new Raycaster(from, way.clone().normalize(), 0, way.length());
    ray.far -= 0.25;
    return ray.intersectObject(mesh).length > 0;
}

const hanging = cafeMap.flatMap((placed) =>
    placed.side ? [{ side: placed.side, mesh: solid(placed) }] : [],
);
/** How many views have a wall, or something on it, between the camera and your head. */
function covered(hides: typeof hiddenSides) {
    let count = 0;
    for (const { camera, me } of views([0.1, 0.3, 0.6, 1])) {
        const hidden = hides(room, camera.position);
        const head = new Vector3(me.x, me.y + 0.95, me.z);
        if (
            hanging.some(
                ({ side, mesh }) =>
                    !hidden[side] && blocks(mesh, camera.position, head),
            )
        )
            count++;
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

it('seldom lets the counter or a lamp hide your head', () => {
    const standing = cafeMap
        .filter(({ piece }) => piece === 'counter' || piece === 'pendant')
        .map((placed) => ({ placed, mesh: solid(placed) }));
    let [count, checked] = [0, 0];
    for (const { camera, me } of views([0.3])) {
        const head = new Vector3(me.x, me.y + 0.95, me.z);
        checked++;
        if (
            standing.some(
                ({ placed, mesh }) =>
                    !(
                        placed.piece === 'pendant' &&
                        tooClose(placed.at, camera.position)
                    ) && blocks(mesh, camera.position, head),
            )
        )
            count++;
    }
    expect(count / checked).toBeLessThan(0.036);
});

it('lets no lamp cover you as you walk around', () => {
    const things = cafeMap
        .filter(({ piece }) => piece === 'pendant')
        .map((placed) => ({ placed, mesh: solid(placed) }));
    const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 90);
    let [count, checked] = [0, 0];
    // Every second metre, in steps of fifteen degrees
    for (const [x, z] of all.spots.filter((spot) =>
        spot.every((at) => Math.round(at * 10) % 20 === 0),
    ))
        for (let i = 0; i < 24; i++) {
            const me = { ...createPlayer(cafe), x, z };
            const look = { yaw: (i * Math.PI) / 12, pitch: 0.3, zoom: 5.4 };
            createView().follow(camera, me, look, 1, cafe);
            const head = new Vector3(x, me.y + 0.95, z);
            checked++;
            for (const { placed, mesh } of things)
                if (
                    !tooClose(placed.at, camera.position) &&
                    blocks(mesh, camera.position, head)
                )
                    count++;
        }
    expect(checked).toBeGreaterThan(300);
    expect(count).toBe(0);
});

it('hangs lamps higher than anyone reaches', () => {
    const lamps = cafeMap.filter(({ piece }) => piece === 'pendant');
    expect(lamps.length).toBeGreaterThan(4);
    const { min } = new Box3().setFromObject(
        new Group().add(...lamps.map(solid)),
    );
    expect(min.y).toBeGreaterThan(2.45);
});

it('draws every seat where you sit', () => {
    const down = new Vector3(0, -1, 0);
    let checked = 0;
    for (const placed of cafeMap)
        for (const use of toPlace([placed], cafe.spawn).uses) {
            if (use.kind !== 'seat') continue;
            const above = new Vector3(use.x, 1.2, use.z);
            const [hit] = new Raycaster(above, down).intersectObject(
                solid(placed),
            );
            const seat = cafe.groundAt(use.x, use.z) + use.height;
            // Everything drawn is bent a little.
            expect(Math.abs(hit.point.y - seat)).toBeLessThan(0.04);
            checked++;
        }
    expect(checked).toBe(15);
});

it('keeps the way from the door to the till free, for a line of guests', () => {
    const till = cafe.uses.find(
        (use) => use.kind === 'stand' && use.name === 'order',
    )!;
    const from = cafe.spawn;
    // Where the first guest stands, in front of the counter
    const to = { x: till.x, z: room.z0 + 2.8 };
    for (let i = 0; i <= 20; i++) {
        const x = from.x + ((to.x - from.x) * i) / 20;
        const z = from.z + ((to.z - from.z) * i) / 20;
        const near = Math.min(
            ...solidsOf(cafe).map((solid) => outside(solid, x, z)),
        );
        // The counter itself is right behind the first one.
        expect(near).toBeGreaterThan(i < 18 ? 0.6 : 0.2);
    }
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

it('keeps the neighbours out of the dark around the room', () => {
    // Or they hang in it when you look in through the front wall.
    const FAR = OUT + 0.2;
    const lost = alley.uses.filter(
        (use) =>
            (use.kind === 'nap' ||
                (use.kind === 'stand' && use.name === 'maggie')) &&
            use.x > room.x0 - FAR &&
            use.x < room.x1 + FAR &&
            use.z > room.z0 - FAR &&
            use.z < room.z1 + FAR,
    );
    expect(lost).toEqual([]);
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

it('looks out of the window from a seat, with nothing in between', () => {
    const [hole] = cafeMap.flatMap((placed) =>
        placed.piece === 'side'
            ? (placed.options.holes ?? [])
                  .filter(({ kind }) => kind === 'window')
                  // The front is turned around, so left and right swap.
                  .map(({ x, w }) => ({ x: placed.at[0] - x, w }))
            : [],
    );
    const seats = cafe.uses.filter(
        (use) =>
            use.kind === 'seat' &&
            Math.cos(use.face) > 0.99 &&
            room.z1 - use.z < 3 &&
            Math.abs(use.x - hole.x) < hole.w / 2,
    );
    expect(seats).toHaveLength(1);
    const [seat] = seats;
    const camera = new PerspectiveCamera(42, 16 / 9, 0.1, 90);
    const me = { ...createPlayer(cafe), x: seat.x, z: seat.z };
    const things = cafeMap.map((placed) => ({ placed, mesh: solid(placed) }));
    const inTheWay = new Set<string>();
    for (const pitch of [0.1, 0.2, 0.3, 0.4, 0.5])
        for (let turn = -20; turn <= 20; turn += 2) {
            const yaw = Math.PI + (turn * Math.PI) / 180;
            const look = { yaw, pitch, zoom: 5.4 };
            createView().follow(camera, me, look, 1, cafe);
            const hidden = hiddenSides(room, camera.position);
            const shown = things.filter(
                ({ placed: { side } }) => !side || !hidden[side],
            );
            // Your head, and the middle of the window above it
            for (const to of [
                new Vector3(me.x, me.y + 0.95, me.z),
                new Vector3(hole.x, 1.75, room.z1),
            ])
                for (const { placed, mesh } of shown)
                    if (blocks(mesh, camera.position, to))
                        inTheWay.add(`${placed.piece} at ${placed.at}`);
        }
    expect([...inTheWay]).toEqual([]);
});

it('stays light enough to draw, with Tom, his glass and yours in it', () => {
    const size = ({ attributes }: BufferGeometry) =>
        attributes.position.count / 3;
    const { torso, head, leg, arm } = buildBody(TOM);
    const glass = buildGlass({ base: 'coffee', milk: 'lots', ice: true });
    const guest = [torso, head, leg, leg, arm, arm, glass, glass].reduce(
        (sum, part) => sum + size(part),
        0,
    );
    expect(guest).toBeLessThan(6_000);
    expect(trianglesOf(cafeMap) + guest).toBeLessThan(40_000);
});
