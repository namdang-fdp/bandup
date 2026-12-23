import { Vector3 } from 'three';
import { expect } from 'vitest';
import {
    BODY,
    collide,
    nearby,
    type Box,
    type Place,
} from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toZones } from '@/features/town/kit/assemble';

/** Finer than the gaps a walker fits through. */
export const STEP = 0.1;
export type Spot = readonly [x: number, z: number];

const inside = ([x0, x1, z0, z1]: Box, x: number, z: number) =>
    x >= x0 && x <= x1 && z >= z0 && z <= z1;
const onGround = ({ floors }: Place, [x, z]: Spot) =>
    floors.some((floor) => inside(floor, x, z));

const around = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
] as const;
type Known = { cells: ReadonlySet<string>; rim: readonly Spot[] };

/** Walks everywhere there is room, onwards from what is known. Stops at the first spot off the ground. */
export function explore(place: Place, known?: Known) {
    const seen = new Set<string>(['0,0']);
    const spots: Spot[] = [];
    const rim: Spot[] = [];
    const queue: Spot[] = known ? [...known.rim] : [[0, 0]];
    for (let cell = queue.pop(); cell; cell = queue.pop()) {
        let open = true;
        for (const [di, dj] of around) {
            const [i, j] = [cell[0] + di, cell[1] + dj];
            const key = `${i},${j}`;
            if (seen.has(key) || known?.cells.has(key)) continue;
            const spot: Spot = [
                place.spawn.x + i * STEP,
                place.spawn.z + j * STEP,
            ];
            const [x, z] = collide(place, ...spot);
            if (Math.hypot(x - spot[0], z - spot[1]) > 1e-6) {
                open = false;
                continue;
            }
            if (!onGround(place, spot))
                return { cells: seen, rim, spots, escape: spot };
            seen.add(key);
            spots.push(spot);
            queue.push([i, j]);
        }
        if (!open) rim.push(cell);
    }
    return { cells: seen, rim, spots, escape: undefined };
}

export const away = ({ x, z }: { x: number; z: number }, spot: Spot) =>
    Math.hypot(spot[0] - x, spot[1] - z);

/** What stops walkers: a box, or a circle as a box without size and `r` around it. */
type Solid = { box: Box; r: number };
export const solidsOf = ({ boxes, circles }: Place): Solid[] => [
    ...boxes
        .filter(([, , , , , bottom]) => !bottom)
        .map((box) => ({ box, r: 0 })),
    ...circles.map(([x, z, r]) => ({ box: [x, x, z, z, 0] as const, r })),
];
export const outside = (
    { box: [x0, x1, z0, z1], r }: Solid,
    x: number,
    z: number,
) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1)) - r;

/** Leans on every gap a little narrower than a walker, and lists where that leads if you cannot walk there. */
export function squeezes(place: Place, { cells, rim }: Known) {
    const solids = solidsOf(place);
    const gaps = solids.flatMap((a, i) =>
        solids.slice(i + 1).flatMap((b) => {
            const [ax0, ax1, az0, az1] = a.box;
            const [bx0, bx1, bz0, bz1] = b.box;
            const wide =
                Math.hypot(
                    Math.max(ax0 - bx1, bx0 - ax1, 0),
                    Math.max(az0 - bz1, bz0 - az1, 0),
                ) -
                a.r -
                b.r;
            if (wide < 0.25 || wide >= BODY * 2) return [];
            // All of the ground between the two, however long.
            const x = [Math.max(ax0, bx0), Math.min(ax1, bx1)];
            const z = [Math.max(az0, bz0), Math.min(az1, bz1)];
            const box: Box = [
                Math.min(...x),
                Math.max(...x),
                Math.min(...z),
                Math.max(...z),
                0,
            ];
            return [{ box, r: 0 }];
        }),
    );
    const known = (x: number, z: number) => {
        const i = Math.round((x - place.spawn.x) / STEP);
        const j = Math.round((z - place.spawn.z) / STEP);
        for (let di = -2; di <= 2; di++)
            for (let dj = -2; dj <= 2; dj++)
                if (cells.has(`${i + di},${j + dj}`)) return true;
        return false;
    };
    return rim.flatMap(([i, j]) => {
        const from: Spot = [place.spawn.x + i * STEP, place.spawn.z + j * STEP];
        if (!gaps.some((gap) => outside(gap, ...from) < 1)) return [];
        return [0, 1, 2, 3, 4, 5, 6, 7].flatMap((eighth) => {
            const way = (eighth * Math.PI) / 4;
            let [x, z] = from;
            // As far as you run in one frame, a dozen times
            for (let n = 0; n < 12; n++)
                [x, z] = collide(
                    place,
                    x + Math.sin(way) * 0.06,
                    z + Math.cos(way) * 0.06,
                );
            return known(x, z) ? [] : [`${x.toFixed(1)},${z.toFixed(1)}`];
        });
    });
}

export const trianglesOf = (list: readonly Placed[]) =>
    toZones(list, 'Sign')
        .flatMap(({ inked, glow, ticks }) => [inked, glow, ticks])
        .reduce(
            (sum, { attributes }) =>
                sum + (attributes.position?.count ?? 0) / 3,
            0,
        );

/** Every spot made for something can be walked to, and is the one you are offered there. */
export function countReached(place: Place, spots: readonly Spot[]) {
    const count = { seat: 0, door: 0, stand: 0, tile: 0 };
    for (const use of place.uses) {
        // Not for you
        if (use.kind === 'nap' || use.kind === 'sound') continue;
        count[use.kind]++;
        const spot = spots.reduce((best, next) =>
            away(use, next) < away(use, best) ? next : best,
        );
        // Maggie is there herself.
        const taken = use.kind === 'stand' && use.name === 'maggie';
        const reach = use.kind === 'seat' || taken ? 0.6 : 0.3;
        expect(away(use, spot)).toBeLessThan(reach);
        // Standing there, that is the one you are offered.
        expect(nearby(place, ...spot)).toBe(
            use.kind === 'seat' || use.kind === 'door' ? use : undefined,
        );
    }
    return count;
}

/** Points along every edge of what is drawn. A trunk has corners at its ends only. */
export function* outline(placed: Placed) {
    const { position } = toZones([placed], 'Sign')[0].inked.attributes;
    const [a, b] = [new Vector3(), new Vector3()];
    for (let i = 0; i < (position?.count ?? 0); i++) {
        a.fromBufferAttribute(position, i);
        b.fromBufferAttribute(position, i % 3 === 2 ? i - 2 : i + 1);
        const steps = Math.ceil(a.distanceTo(b) / 0.2);
        for (let step = 0; step < steps; step++)
            yield a
                .clone()
                .lerp(b, step / steps)
                .toArray();
    }
}
