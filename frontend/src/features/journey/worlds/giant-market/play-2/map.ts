/** The tower of goods: three floors that go up to the north, each with a wall full of things. */
import type { Placed } from '@/features/town/kit';
import type { Point } from '../../../street/chapter';
import { ground, own, solid } from '../../../street/data/parts';
import type { Spot } from '../../../street/logic/spot';
import { hall, TOWER } from '../place/hall';
import { DARK_WOOD, drawCrate, heap, slabs, WOOD } from '../place/parts';

const [X0, X1, , FRONT] = TOWER;
/** How high you stand on each floor, and from where to where it goes. */
export const LEVELS = [
    { y: 1.35, back: -2.2, front: FRONT },
    { y: 2.7, back: -5, front: -2.2 },
    { y: 4.05, back: -7.6, front: -5 },
] as const;
const TOP = 5.5;
const BACK = -9;
/** From the first floor to the second. */
export const STAIRS = { x0: 35.1, x1: 36.4, z0: -2.5, z1: -0.9 };

export type Ware =
    | 'green1'
    | 'green2'
    | 'green3'
    | 'red'
    | 'hatLeft'
    | 'drumLeft'
    | 'drumRight'
    | 'book1'
    | 'book2'
    | 'bookCat'
    | 'orangeBox'
    | 'orange'
    | 'umbrella'
    | 'bag';
/** In the wall behind a floor: you see its front, and pull it to the south. */
const inWall = (level: 0 | 1 | 2, x: number): Point & { level: number } => ({
    level,
    x,
    y: LEVELS[level].y,
    z: LEVELS[level].back + 0.3,
});
export const WARES: Record<Ware, Point & { level: number }> = {
    hatLeft: inWall(0, 28.9),
    drumLeft: inWall(0, 30.25),
    green1: inWall(0, 31.6),
    red: inWall(0, 32.95),
    green2: inWall(0, 34.25),
    green3: inWall(0, 37.3),
    drumRight: inWall(0, 38.7),
    book1: inWall(1, 34),
    book2: inWall(1, 37.7),
    bookCat: { level: 1, x: 31.1, y: LEVELS[1].y, z: -3.05 },
    orangeBox: inWall(2, 31),
    orange: inWall(2, 32.6),
    umbrella: inWall(2, 34.9),
    bag: inWall(2, 36.5),
};
export const AT = {
    /** On the biscuit, in the bakery. */
    na: { x: 1.1, z: -9.5, y: 0.86 },
    start: { x: 2.7, z: -9 },
    nga: { x: 31.9, z: 2.1 },
    phuc: { x: 27, z: 2.6 },
    phucLadder: { x: 28.95, z: 1.25 },
    ladder: { x: 29.9, z: 0.95 },
    firstFloor: { x: 29.9, z: -0.6 },
    cat: { x: 30.7, z: -4 },
    /** On the second floor, and where it ends. */
    rope: { x: 29.3, z: -4.65 },
    thirdFloor: { x: 29.4, z: -6.1 },
    /** Where you fall, and where the bag is opened. */
    pillows: { x: 33.4, z: 3.4 },
    bag: { x: 34.4, z: 3.2 },
    /** Where the hen comes. */
    hen: { x: 14.2, z: 2.6 },
    tiny: { x: 13.7, z: 7.9 },
} as const satisfies Record<string, Spot & { y?: number }>;

const CRATES = ['#c98d55', '#b98a63', '#d8b078', '#a98fb8', '#c7a17c'];
/** A floor with the wall under it, packed with crates. */
const block = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y0: number,
    y1: number,
    seed: number,
): Placed =>
    own(
        [(x0 + x1) / 2, (z0 + z1) / 2],
        {
            draw({ inked, random }) {
                // Its top lies under the boards.
                const [w, d, h] = [x1 - x0, z1 - z0, y1 - y0 - 0.05];
                inked.box(w, h - 0.1, d, '#b98a63', 0, y0, 0);
                inked.box(w + 0.1, 0.1, d + 0.1, WOOD, 0, y0 + h - 0.1, 0);
                let x = -w / 2;
                while (x < w / 2 - 0.3) {
                    const wide = Math.min(random(0.8, 1.35), w / 2 - x);
                    drawCrate(
                        inked,
                        x + wide / 2,
                        y0,
                        d / 2 - 0.02,
                        wide - 0.04,
                        h - 0.12,
                        0.1,
                        CRATES[Math.floor(random(0, 5))],
                    );
                    x += wide;
                }
            },
        },
        seed,
    );
const planks = (x0: number, x1: number, z0: number, z1: number, y: number) =>
    slabs([x0, x1, z0, z1], ['#d8a870', '#c1874f'], y + 0.012);

/** Loose things on the edges of the floors: they show how crooked the tower is. */
export const LOOSE: readonly Point[] = [
    { x: 33.1, y: LEVELS[1].y, z: -2.42 },
    { x: 38.9, y: LEVELS[1].y, z: -2.42 },
    { x: 33.7, y: LEVELS[2].y, z: -5.2 },
    { x: 38.6, y: LEVELS[2].y, z: -5.2 },
    { x: 29.6, y: TOP, z: -8.2 },
    { x: 33, y: TOP, z: -8.2 },
    { x: 37.6, y: TOP, z: -8.2 },
];
const STEPS = 5;
const { x0: S0, x1: S1, z0: SZ0, z1: SZ1 } = STAIRS;
const wall = (x0: number, x1: number, z: number) =>
    solid(x0, x1, z - 0.06, z + 0.06, 0.1);
const [L1, L2, L3] = LEVELS;

const tower: readonly Placed[] = [
    block(X0, X1, L1.back, L1.front, 0, L1.y, 3),
    block(X0, S0, BACK, L2.front, L1.y, L2.y, 4),
    block(S1, X1, BACK, L2.front, L1.y, L2.y, 5),
    block(X0, X1, BACK, L3.front, L2.y, L3.y, 6),
    block(X0, X1, BACK, L3.back, L3.y, TOP, 7),
    ...LEVELS.flatMap(({ y, back, front }, i) => [
        // Thin, for standing on: the block below is what you see.
        ground(X0, X1, back, front, { h: y, color: '#cf9a62' }),
        planks(X0 + 0.1, X1 - 0.1, back, front, y),
        // The edge of each floor
        ...(i === 1
            ? [wall(X0, S0, front), wall(S1, X1, front)]
            : [wall(X0, X1, front)]),
    ]),
    wall(X0, X1, L3.back),
    solid(X0 - 0.1, X0 + 0.05, BACK, FRONT, 0.1),
    solid(X1 - 0.05, X1 + 0.1, BACK, FRONT, 0.1),
    solid(X0, X1, BACK - 0.1, BACK, 0.1),
    ...Array.from({ length: STEPS }, (_, i) => {
        const deep = (SZ1 - L2.front) / STEPS;
        return ground(S0, S1, L2.front, SZ1 - i * deep, {
            h: L1.y + ((i + 1) * (L2.y - L1.y)) / STEPS,
            color: i % 2 ? '#a8683f' : '#bb7c4e',
        });
    }),
    // Both sides of the steps
    solid(S0 - 0.1, S0, SZ0, SZ1, 0.1),
    solid(S1, S1 + 0.1, SZ0, SZ1, 0.1),
    ...LOOSE.filter(({ y }) => y < TOP).map(({ x, z }) =>
        solid(x - 0.3, x + 0.3, z - 0.25, z + 0.25, 0.1),
    ),
    // Nobody gets past it.
    heap([39.9, 41.8, 1.4, 13.3]),
    heap([35.2, 39.4, -13.5, -9.7]),
];

/** Ten ropes on hooks. Any of them will do. */
const ropes: Placed = own([27, 1.1], {
    draw({ inked }) {
        for (const x of [-1, 1]) inked.box(0.1, 1.5, 0.1, DARK_WOOD, x, 0, 0);
        for (const y of [0.62, 1.4]) inked.box(2.2, 0.09, 0.1, WOOD, 0, y, 0);
    },
    boxes: [[-1.1, 1.1, -0.15, 0.15, 1.5]],
});

export const map = hall({
    start: { ...AT.start, face: -1.7 },
    without: ['tower'],
    always: [...tower, ropes],
    middle: -2,
    toys: [{ id: 'cat', kind: 'cat', x: 20.4, z: -1, y: 0 }],
});
