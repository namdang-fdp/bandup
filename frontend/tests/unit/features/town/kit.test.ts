import { Texture, Vector3, type BufferGeometry } from 'three';
import { expect, it, vi } from 'vitest';
import { Batch, createRandom } from '@/features/town/engine/batch';
import { createMaterials } from '@/features/town/engine/materials';
import { SHADE } from '@/features/town/engine/player';
import { MOODS } from '@/features/town/engine/sky';
import { collide, type Side } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace, toZones } from '@/features/town/kit/assemble';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

const spawn = { x: 0, z: 0, face: 0, yaw: 0 };
const place = (...list: Placed[]) => toPlace(list, spawn);
const zones = (...list: Placed[]) => toZones(list, 'Sign');
const points = (...list: Placed[]) =>
    Array.from(zones(...list)[0].inked.getAttribute('position').array);

/** x0, x1, z0, z1 around everything. */
function around(xs: number[], zs: number[]) {
    return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
}
function drawn(piece: Placed) {
    const all = points(piece);
    return around(
        all.filter((_, i) => i % 3 === 0),
        all.filter((_, i) => i % 3 === 2),
    );
}
function blocked(piece: Placed) {
    const { boxes } = place(piece);
    return around(
        boxes.flatMap(([x0, x1]) => [x0, x1]),
        boxes.flatMap(([, , z0, z1]) => [z0, z1]),
    );
}

const at = [7, -9] as const;
const solid: Placed[] = [
    { piece: 'wall', at, options: { w: 5 } },
    { piece: 'low', at, options: { w: 3, look: 'rope' } },
    { piece: 'low', at, options: { w: 3, look: 'hedge' } },
    { piece: 'gate', at, options: { w: 2.6 } },
    { piece: 'tarp', at },
    { piece: 'bench', at },
];
it.each(
    solid.flatMap((piece) =>
        [0, 1, 2, 3].map((turn) => ({ ...piece, turn }) as Placed),
    ),
)('blocks $piece where it is drawn, turned $turn times', (piece) => {
    const shape = drawn(piece);
    blocked(piece).forEach((side, i) =>
        // Everything drawn leans a little.
        expect(Math.abs(side - shape[i])).toBeLessThan(0.15),
    );
});

it('hangs flowers higher than the camera goes', () => {
    const trellis: Placed = {
        piece: 'trellis',
        at: [0, 0],
        options: { w: 3.4, d: 2.6 },
    };
    const [{ inked }] = zones(trellis);
    const { circles } = place(trellis);
    const { array, count } = inked.getAttribute('position');
    const colors = inked.getAttribute('color').array;
    const shades = new Set<string>();
    for (let i = 0; i < count; i++) {
        const [x, y, z] = array.slice(i * 3);
        shades.add(colors.slice(i * 3, i * 3 + 3).join());
        const post = circles.some(
            ([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.1,
        );
        if (!post) expect(y).toBeGreaterThan(2.9);
    }
    // Wood, two kinds of flowers and two of leaves
    expect(shades.size).toBe(5);
});

const fronts = ['shutter', 'doors', 'window', 'grille', 'radio'] as const;
const shops = ['banhMi', 'books', 'cafe', 'florist'] as const;
const houses: Placed[] = [
    ...fronts.map((front) => ({ floors: 2, front })),
    ...shops.map((shop) => ({ floors: 1, shop })),
    { floors: 0 },
].map((look) => ({ piece: 'house', at, options: { w: 4, d: 2.6, ...look } }));
it.each(
    houses.flatMap((house) => [0, 1, 2, 3].map((turn) => ({ ...house, turn }))),
)(
    'has no invisible walls around a house: $options, turned $turn times',
    (house) => {
        const [x0, x1, z0, z1] = drawn(house);
        const [a0, a1, b0, b1] = blocked(house);
        // What sticks out is the alley's business: awnings, balconies, roofs.
        expect(x0 - a0).toBeLessThan(0.15);
        expect(a1 - x1).toBeLessThan(0.15);
        expect(z0 - b0).toBeLessThan(0.15);
        expect(b1 - z1).toBeLessThan(0.15);
    },
);

it.each([
    ['banhMi', 0.4, 0.6],
    ['books', 0.7, 0.85],
    ['florist', 0, 0.6],
] as const)('makes the goods of %s solid', (shop, x, z) => {
    const street = place(
        { piece: 'floor', at: [0, 0], options: { w: 9, d: 9 } },
        { piece: 'house', at: [0, 0], options: { w: 4, floors: 0, shop } },
    );
    expect(collide(street, x, z)).not.toEqual([x, z]);
    expect(collide(street, x, 1.4)).toEqual([x, 1.4]);
});

it('dresses neighbours differently', () => {
    const colors = (seed: number) =>
        zones({
            piece: 'house',
            at,
            seed,
            options: { w: 4, floors: 1, front: 'doors' },
        })[0].inked.getAttribute('color').array;
    expect(colors(1)).toEqual(colors(1));
    expect(colors(1)).not.toEqual(colors(2));
});

it('leaves out the balcony of a house without one', () => {
    const over = (balcony?: boolean) => {
        const house: Placed = {
            piece: 'house',
            at: [0, 0],
            options: { w: 4, floors: 1, balcony },
        };
        const all = points(house);
        // In front of the wall, above the ground floor and below the roof
        return all.some(
            (z, i) =>
                i % 3 === 2 && z > 0.5 && all[i - 1] > 3 && all[i - 1] < 4,
        );
    };
    expect(over()).toBe(true);
    expect(over(false)).toBe(false);
});

it('puts light on the ground in front of a shop', () => {
    const { pools } = zones({
        piece: 'house',
        at: [0, 0],
        options: { w: 4, floors: 0, shop: 'books' },
    })[0];
    const { count, array } = pools.getAttribute('position');
    expect(count).toBeGreaterThan(0);
    expect(Array.from(array).every((y, i) => i % 3 !== 1 || y > 0)).toBe(true);
});

it('lays chalk, the shadow of the player and light on each other, or one would hide or flicker', () => {
    const heights = (geometry: BufferGeometry) =>
        Array.from(geometry.getAttribute('position').array).filter(
            (_, i) => i % 3 === 1,
        );
    const [chalk] = zones({ piece: 'hopscotch', at: [0, 0] });
    const top = Math.max(...chalk.signs.flatMap((s) => heights(s.geometry)));
    expect(SHADE - top).toBeGreaterThan(0.005);
    const lit: Placed[] = [
        { piece: 'lamp', at: [0, 0] },
        { piece: 'house', at: [0, 0], options: { w: 4, floors: 0 } },
        {
            piece: 'house',
            at: [0, 0],
            options: { w: 4, floors: 0, shop: 'florist' },
        },
    ];
    for (const piece of lit)
        expect(
            Math.min(...heights(zones(piece)[0].pools)) - SHADE,
        ).toBeGreaterThan(0.005);
});

it('lights the ground under the middle of a string, where asked', () => {
    const under = (pool?: boolean) =>
        zones({
            piece: 'lights',
            at: [2, 0],
            options: { to: [10, -4], h: 4, pool },
        })[0].pools;
    expect(under().getAttribute('position')?.count ?? 0).toBe(0);
    const pools = under(true);
    pools.computeBoundingBox();
    const middle = pools.boundingBox!.getCenter(new Vector3());
    // Everything drawn is bent a little.
    expect(middle.x).toBeCloseTo(7, 0);
    expect(middle.z).toBeCloseTo(-2, 0);
});

it('puts the light out by day', () => {
    const { pool, follow } = createMaterials();
    expect(pool.visible).toBe(false);
    follow(MOODS.night, 1);
    expect(pool.visible).toBe(true);
    expect(pool.opacity).toBeCloseTo(0.3);
    follow(MOODS.noon, 1);
    expect(pool.visible).toBe(false);
});

it('turns a house around the middle of its front', () => {
    const { boxes } = place({
        piece: 'house',
        at: [10, 0],
        turn: 1,
        options: { w: 4, d: 2.6, floors: 0 },
    });
    expect(boxes).toHaveLength(1);
    [7.4, 10, -2, 2].forEach((side, i) =>
        expect(boxes[0][i]).toBeCloseTo(side),
    );
});

it('turns seats together with what they belong to', () => {
    const [flat, turned] = [0, 1].map(
        (turn) => place({ piece: 'bench', at: [0, 0], turn }).uses,
    );
    expect(flat).toHaveLength(2);
    flat.forEach(({ x, z, face }, i) => {
        expect(turned[i].x).toBeCloseTo(z);
        expect(turned[i].z).toBeCloseTo(-x);
        expect(turned[i].face).toBeCloseTo(face + Math.PI / 2);
    });
});

it('sits people around a table looking at it', () => {
    const { uses, circles } = place({
        piece: 'table',
        at: [3, 3],
        turn: 0.3,
        options: { seats: 3 },
    });
    expect(uses).toHaveLength(3);
    expect(circles).toHaveLength(4);
    for (const { x, z, face } of uses) {
        const away = Math.hypot(3 - x, 3 - z);
        expect(away).toBeCloseTo(0.75);
        expect(x + Math.sin(face) * away).toBeCloseTo(3);
        expect(z + Math.cos(face) * away).toBeCloseTo(3);
    }
});

it('keeps every other piece the same when one is added', () => {
    const street: Placed[] = [
        { piece: 'house', at: [1, 1], options: { w: 4, floors: 1 } },
        { piece: 'tree', at: [5, 5], seed: 3, options: { r: 0.3 } },
    ];
    const before = points(...street);
    const bike: Placed = { piece: 'bike', at: [8, 8] };
    const after = points(bike, ...street);
    expect(after.length).toBeGreaterThan(before.length);
    expect(after.slice(-before.length)).toEqual(before);
});

it('stands you on the higher floor where two meet', () => {
    const { groundAt } = place(
        { piece: 'floor', at: [0, 0], options: { w: 4, d: 4 } },
        { piece: 'floor', at: [1, 0], options: { w: 2, d: 2, h: 0.13 } },
    );
    expect(groundAt(-1, 0)).toBe(0);
    expect(groundAt(1, 0)).toBe(0.13);
    expect(groundAt(9, 9)).toBe(0);
});

it('has no ground on scenery', () => {
    const road = { w: 9, d: 3, walkable: false };
    const { floors } = place(
        { piece: 'floor', at: [0, 0], options: road },
        { piece: 'floor', at: [0, 3], options: { w: 2, d: 3 } },
    );
    expect(floors).toHaveLength(1);
});

it('leaves room between the ground and the edge, so a missing wall shows', () => {
    const { edge } = place({
        piece: 'floor',
        at: [0, 0],
        options: { w: 4, d: 6 },
    });
    expect(edge).toEqual({ x0: -4, x1: 4, z0: -5, z1: 5 });
});

it('groups pieces by squares of twelve metres', () => {
    const tree = (x: number): Placed => ({
        piece: 'tree',
        at: [x, 0],
        options: { r: 0.3 },
    });
    expect(zones(tree(0), tree(11))).toHaveLength(1);
    expect(zones(tree(0), tree(11), tree(13))).toHaveLength(2);
});

it('gives scenery a zone of its own, or it would keep its neighbours from being skipped', () => {
    const tree: Placed = { piece: 'tree', at: [1, 1], options: { r: 0.3 } };
    const slab = (walkable: boolean): Placed => ({
        piece: 'floor',
        at: [2, 2],
        options: { w: 40, d: 40, walkable },
    });
    expect(zones(tree, slab(true))).toHaveLength(1);
    expect(zones(tree, slab(false))).toHaveLength(2);
});

it('puts what hangs on a wall in the zone of that wall', () => {
    const counter: Placed = { piece: 'counter', at, options: { w: 4 } };
    const shelf = (side: Side): Placed => ({
        piece: 'bookcase',
        side,
        at,
        options: { w: 2 },
    });
    const list = [counter, shelf('back'), shelf('left'), shelf('back')];
    const sides = zones(...list).map(({ side }) => side);
    expect(sides).toEqual([undefined, 'back', 'left']);
});

it('joins floors of one height without a line of ink between them', () => {
    const [zone] = zones(
        { piece: 'floor', at: [1, 1], options: { w: 2, d: 2 } },
        { piece: 'floor', at: [3, 1], options: { w: 2, d: 2 } },
        { piece: 'floor', at: [3, 3], options: { w: 9, d: 9, h: -0.02 } },
        { piece: 'floor', at: [5, 1], options: { w: 2, d: 2, h: 0.13 } },
    );
    const ids = new Set(zone.inked.getAttribute('partId').array);
    expect(ids.size).toBe(2);
});

it('numbers the hopscotch in walking order', () => {
    const { uses } = place({ piece: 'hopscotch', at: [0, 0] });
    expect(uses.map((use) => use.kind === 'tile' && use.note)).toEqual([
        0, 1, 2, 3, 4, 5,
    ]);
    const ahead = uses.map(({ z }) => -z);
    expect(ahead).toEqual([...ahead].sort((a, b) => a - b));
    expect(new Set(ahead).size).toBe(6);
});

it('names shops on a board and gives the café its door', () => {
    const cafe: Placed = {
        piece: 'house',
        at: [1, 1],
        options: { w: 8, floors: 1, shop: 'cafe' },
    };
    expect(zones(cafe)[0].signs).toHaveLength(1);
    expect(place(cafe).uses).toMatchObject([{ kind: 'door', to: 'cafe' }]);
});

it('draws leaves with fewer facets when told to', () => {
    const triangles = (shape?: { facets: number }) => {
        const batch = new Batch(createRandom(1));
        batch.blob(0.2, 'green', 0, 0, 0, shape);
        return batch.build().getAttribute('position').count / 3;
    };
    expect(triangles()).toBe(320);
    expect(triangles({ facets: 1 })).toBe(80);
});
