/** Where you can walk, what stops you at its edge, and what grows outside. All of it from a list of areas. */
import { createRandom } from '@/features/town/engine/random';
import type { Placed } from '@/features/town/kit';
import { ground, solid } from '../../../street/data/parts';
import type { Area, Spot } from '../../../street/logic/spot';
import { GRASS_DARK } from './parts';
import { bush, fern, pine, rock, leafy } from './plants';

/** Metres along a side of a cell. Areas start and end on cells. */
const CELL = 0.5;
const key = (i: number, j: number) => `${i},${j}`;

/** The cells of a list of areas. */
function cellsOf(areas: readonly Area[]) {
    const cells = new Set<string>();
    for (const [x0, x1, z0, z1] of areas)
        for (let i = Math.round(x0 / CELL); i < Math.round(x1 / CELL); i++)
            for (let j = Math.round(z0 / CELL); j < Math.round(z1 / CELL); j++)
                cells.add(key(i, j));
    return cells;
}
const cellAt = ({ x, z }: Spot) =>
    key(Math.floor(x / CELL), Math.floor(z / CELL));

/** Walls nobody sees, all around the places where you walk. */
export function edgeOf(areas: readonly Area[], h = 0.5): Placed[] {
    const inside = cellsOf(areas);
    const edge = new Map<number, Set<number>>();
    for (const cell of inside) {
        const [i, j] = cell.split(',').map(Number);
        for (let di = -1; di <= 1; di++)
            for (let dj = -1; dj <= 1; dj++) {
                if (inside.has(key(i + di, j + dj))) continue;
                const row = edge.get(j + dj) ?? new Set();
                edge.set(j + dj, row.add(i + di));
            }
    }
    const walls: Placed[] = [];
    for (const [j, row] of edge) {
        const all = [...row].sort((a, b) => a - b);
        for (let n = 0; n < all.length;) {
            let end = n;
            while (all[end + 1] === all[end] + 1) end++;
            walls.push(
                solid(
                    all[n] * CELL,
                    (all[end] + 1) * CELL,
                    j * CELL,
                    (j + 1) * CELL,
                    h,
                ),
            );
            n = end + 1;
        }
    }
    return walls;
}

/** The floor of the forest, with holes for water and for the gorge. */
export function floorOf(all: Area, holes: readonly Area[]): Placed[] {
    const left = holes.reduce<Area[]>(
        (pieces, [x0, x1, z0, z1]) =>
            pieces.flatMap((piece) => {
                const [a, b, c, d] = piece;
                const [u, v] = [Math.max(a, x0), Math.min(b, x1)];
                const [s, e] = [Math.max(c, z0), Math.min(d, z1)];
                if (u >= v || s >= e) return [piece];
                const around: Area[] = [
                    [a, b, c, s],
                    [a, b, e, d],
                    [a, u, s, e],
                    [v, b, s, e],
                ];
                return around.filter(([i, j, k, l]) => j > i && l > k);
            }),
        [all],
    );
    return left.map((area) =>
        ground(...area, { h: -0.03, walkable: false, color: GRASS_DARK }),
    );
}

/** How far to the north the nearest cell is where you walk: what stands here must not hide it. */
function room(inside: ReadonlySet<string>, { x, z }: Spot, most = 9) {
    for (let far = 0; far < most; far += CELL)
        for (const dx of [-1.3, -0.5, 0.3, 1.1]) {
            // The camera looks a little to the west.
            const over = { x: x + dx - far * 0.22, z: z - far };
            if (inside.has(cellAt(over))) return far;
        }
    return most;
}
const near = (inside: ReadonlySet<string>, { x, z }: Spot, r: number) => {
    for (let dx = -r; dx <= r; dx += CELL)
        for (let dz = -r; dz <= r; dz += CELL)
            if (inside.has(cellAt({ x: x + dx, z: z + dz }))) return true;
    return false;
};

/**
 * Fills `bounds` with a forest: low things where a tree would stand between the camera and the
 * path, pines where there is room for them. Nothing grows in `areas` or in `bare`.
 */
export function grow(
    areas: readonly Area[],
    [x0, x1, z0, z1]: Area,
    {
        bare = [],
        seed = 1,
        flowers = '#d6578c',
    }: { bare?: readonly Area[]; seed?: number; flowers?: string } = {},
): Placed[] {
    const random = createRandom(seed);
    const inside = cellsOf(areas);
    const empty = cellsOf(bare);
    const all: Placed[] = [];
    const free = (spot: Spot, r: number) =>
        !near(inside, spot, r) && !near(empty, spot, r);
    // A hedge right at the edge, so you see where the way ends
    for (let x = x0; x < x1; x += 0.8)
        for (let z = z0; z < z1; z += 0.8) {
            const spot = { x: x + random(0, 0.5), z: z + random(0, 0.5) };
            if (!free(spot, 0.3) || !near(inside, spot, 1)) continue;
            const n = all.length + seed;
            const kind = random();
            if (kind < 0.5)
                all.push(
                    bush(spot, random(0.3, 0.46), n, {
                        flowers: random() < 0.28 ? flowers : undefined,
                    }),
                );
            else if (kind < 0.68) all.push(rock(spot, random(0.24, 0.5), n));
            else if (kind < 0.9) all.push(fern(spot, random(0.35, 0.55), n));
        }
    // The forest behind it
    for (let x = x0; x < x1; x += 1.9)
        for (let z = z0; z < z1; z += 1.8) {
            const spot = { x: x + random(0, 1.4), z: z + random(0, 1.3) };
            if (!free(spot, 1)) continue;
            const high = room(inside, spot) * 0.86;
            const n = all.length + seed;
            if (high < 1.5)
                all.push(
                    random() < 0.6
                        ? bush(spot, random(0.42, 0.62), n, {
                              flowers: random() < 0.25 ? flowers : undefined,
                          })
                        : rock(spot, random(0.4, 0.7), n),
                );
            else if (high < 3.4) all.push(pine(spot, high * 0.9, n));
            else
                all.push(
                    random() < 0.8
                        ? pine(spot, Math.min(high, random(3.6, 6)), n)
                        : leafy(spot, Math.min(high, random(3.4, 4.6)), n),
                );
        }
    return all;
}
