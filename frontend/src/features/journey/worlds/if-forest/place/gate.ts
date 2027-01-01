/** The gate of the forest: bus stop, a tunnel of roots, three stone gates, bees, and the stream. */
import { CircleGeometry, TorusGeometry } from 'three';
import type { World } from '@/features/town/engine/world';
import type { Placed } from '@/features/town/kit';
import type { Group } from '../../../street/chapter';
import { drawn, ground, own } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import { edgeOf, floorOf, grow } from './land';
import {
    board,
    boulder,
    bus,
    busStop,
    drawStump,
    fence,
    gate,
    hut,
    lawn,
    patch,
    post,
    river,
    trail,
} from './parts';
import { BARK, leafy } from './plants';
import {
    ARM,
    BEES,
    BRANCH,
    CAVE,
    CLEARING,
    GORGE,
    ISLAND,
    LANES,
    MEADOW,
    STOP,
    STREAM,
} from './spots';

/** How high the floor lies behind the mushrooms. */
export const LEDGE = 0.9;
/** The three steps of the mushrooms, and the three down again. */
export const STEPS = { x: 24, w: 0.8, down: 30.8 };
export const BOARD = { x: 13.2, z: -2.4 };
export const HUT = { x: 8.6, z: -4.9 };
/** It hears what you promise. */
export const STUMP = { x: 54, z: -12.9 };
export const HIVES = [38.6, 42.6, 46.6].map((x) => ({ x, z: -11.6, y: 2 }));

const AREAS: readonly Area[] = [
    STOP,
    CAVE,
    CLEARING,
    ...Object.values(LANES),
    BEES,
    MEADOW,
    [BRANCH.x - 0.5, BRANCH.x + 0.5, -17, -14],
    ISLAND,
];
/** Nothing grows here: water, houses, and the walls of the tunnel. */
const BARE: readonly Area[] = [
    ARM,
    STREAM,
    [5, 12.5, -8.5, -3],
    [14.5, 34, -5.5, 4.5],
    [33.5, 46, -7, -4],
];

const DARK_ROOT = '#5d4150';
/** Roots as thick as a house, along the tunnel. */
const roots = (x0: number, x1: number, z: number, h: number, seed: number) =>
    drawn(
        ({ inked, random }) => {
            for (let x = x0; x < x1; x += 1.15)
                inked.cyl(
                    random(0.34, 0.5),
                    random(0.55, 0.75),
                    h * random(0.85, 1.1),
                    random() < 0.5 ? DARK_ROOT : '#6b4c58',
                    x,
                    0,
                    z + random(-0.2, 0.2),
                    { sides: 8, rot: [0, 0, random(-0.12, 0.12)] },
                );
        },
        [0, 0],
        seed,
    );
/** An arch of roots over the way in and out. */
const arch = (x: number): Placed =>
    drawn(
        ({ inked }) => {
            inked.add(new TorusGeometry(2.7, 0.42, 8, 18, Math.PI), BARK, {
                pos: [0, 0, 0],
                rot: [0, Math.PI / 2, 0],
                scale: [1, 1.15, 1],
            });
            for (const [z, y] of [
                [-2, 2.6],
                [-0.8, 3.2],
                [0.7, 3.2],
                [1.9, 2.7],
            ])
                inked.blob(0.6, '#4b8a5f', 0, y, z, { facets: 2 });
        },
        [x, 0],
    );
const roof = drawn(
    ({ inked, random }) => {
        for (let x = CAVE[0] + 1; x < CAVE[1]; x += 1.7)
            for (let z = -2.6; z < 3.4; z += 1.7)
                inked.blob(
                    random(1.1, 1.5),
                    random() < 0.5 ? '#3f7d5c' : '#4b8a5f',
                    x,
                    random(2.9, 3.4),
                    z,
                    { facets: 2, scale: [1, 0.6, 1] },
                );
    },
    [0, 0],
    5,
);

const cave: Placed[] = [
    ground(CAVE[0], 24, CAVE[2], CAVE[3], { color: '#8d80a8' }),
    ground(24, 26.4, CAVE[2], CAVE[3], { color: '#7a6e96' }),
    ground(26.4, STEPS.down, CAVE[2], CAVE[3], { h: LEDGE, color: '#8d80a8' }),
    ground(STEPS.down, 31.5, CAVE[2], CAVE[3], { h: 0.6, color: '#85789f' }),
    ground(31.5, 32.2, CAVE[2], CAVE[3], { h: 0.3, color: '#7a6e96' }),
    ground(32.2, CAVE[1], CAVE[2], CAVE[3], { color: '#8d80a8' }),
    // You stand on the caps; they are drawn where they move.
    ...[0, 1, 2].map((i) =>
        own([STEPS.x + STEPS.w * (i + 0.5), 0], {
            draw: () => {},
            floors: [
                [-STEPS.w / 2, STEPS.w / 2, -2.5, 2.5, ((i + 1) * LEDGE) / 3],
            ],
        }),
    ),
    roots(15.2, 34, -3.3, 3.2, 3),
    roots(15.2, 34, -4.4, 4.2, 4),
    roots(15.6, 33.6, 3.2, 0.7, 6),
    drawn(
        ({ inked, glow, random }) => {
            // Small mushrooms that always shine a little
            for (let x = 16; x < 33; x += 1.3) {
                const high = x > 26.4 && x < 31 ? LEDGE : 0;
                const z = random() < 0.6 ? -2.25 : 2.2;
                inked.cyl(0.03, 0.04, 0.16, '#fbe9cf', x, high, z, {
                    sides: 6,
                });
                glow.add(new CircleGeometry(0.1, 10), '#8fe0c8', {
                    pos: [x, high + 0.17, z],
                    rot: [-Math.PI / 2, 0, 0],
                });
            }
        },
        [0, 0],
        8,
    ),
];

const bank = ({ x, z }: { x: number; z: number }): Placed =>
    own([x, z], {
        draw(world) {
            drawStump(world, 0.62, 0.85);
            // Somebody is in there.
            for (const side of [-1, 1])
                world.inked.blob(0.09, '#3a2430', side * 0.22, 0.56, 0.6, {
                    facets: 1,
                    scale: [1, 1.3, 0.5],
                });
            world.inked.box(0.26, 0.05, 0.06, '#3a2430', 0, 0.26, 0.64, {
                rot: [0, 0, 0.08],
            });
            world.inked.blob(0.2, '#79a96a', 0.3, 0.9, -0.1, {
                facets: 1,
                scale: [1.4, 0.5, 1],
            });
        },
        circles: [[0, 0, 0.72]],
    });

const drawHives = ({ inked }: World) => {
    inked.box(11.5, 0.22, 0.22, BARK, 42.6, 2.95, -11.6);
    for (const x of [36.9, 48.3])
        inked.cyl(0.18, 0.24, 3.1, BARK, x, 0, -11.6, { sides: 8 });
    for (const { x, y, z } of HIVES) {
        inked.cyl(0.02, 0.02, 0.5, '#3a2430', x, y + 0.45, z);
        for (const [r, dy] of [
            [0.2, 0.32],
            [0.34, 0.14],
            [0.38, -0.06],
            [0.3, -0.25],
            [0.18, -0.4],
        ])
            inked.cyl(
                r,
                r,
                0.2,
                dy % 0.2 ? '#e6b04f' : '#d99a3c',
                x,
                y + dy,
                z,
                {
                    sides: 14,
                },
            );
        inked.blob(0.08, '#3a2430', x, y, z + 0.36, { facets: 1 });
    }
};

const always: Placed[] = [
    ...floorOf([-24, 88, -66, 26], [ARM, STREAM, GORGE]),
    ...lawn(STOP),
    ...cave,
    ...lawn(CLEARING),
    ...lawn([34.5, 46, -8, -4]),
    ...lawn(BEES),
    ...lawn(MEADOW),
    ...river(ARM),
    ...lawn(ISLAND),
    own([BRANCH.x, -15.5], {
        draw: () => {},
        floors: [[-0.5, 0.5, -1.7, 1.7, 0.12]],
    }),
    ...river(STREAM),
    // The ways of sand
    patch(4, 0.6, 5.6, 2.9),
    trail([
        [6, 0.3],
        [10.5, 0.2],
        [15.6, 0],
    ]),
    patch(39.6, -0.6, 5.2, 2.7),
    trail([
        [32.6, 0],
        [35, -0.4],
        [38, -0.6],
    ]),
    ...[36, 39.5, 43].map((x) =>
        trail(
            [
                [x, -1.6],
                [x, -4.4],
                [x, -7.4],
            ],
            1.5,
        ),
    ),
    trail([
        [36, -7],
        [36.6, -9.3],
        [41, -9.6],
        [46, -9.4],
        [51, -9.7],
        [55, -10.6],
        [56.5, -13.4],
    ]),
    trail([
        [56.5, -17.3],
        [56.4, -19],
        [56.5, -20.8],
    ]),
    // At the bus stop
    bus(0.6, 2.9),
    busStop(1.5, -2.2),
    hut(HUT.x, HUT.z),
    board(BOARD.x, BOARD.z),
    post(5, 3.3),
    post(14.3, 2.6),
    fence(5.6, 14, 4, 4),
    fence(33.4, 45.6, 4.1, 4.1),
    fence(37.2, 38.3, -4.5, -7),
    fence(40.7, 41.8, -4.5, -7),
    post(50.6, -7.1),
    post(61.6, -18),
    boulder(60.6, -12.6, 0.6, 3),
    boulder(52.1, -19.4, 0.5, 5),
    boulder(44.9, 2.4, 0.5, 2),
    bank(STUMP),
    drawn(drawHives, [0, 0], 1),
    ...edgeOf(AREAS),
    ...grow(AREAS, [-14, 74, -32, 12], {
        bare: [...BARE, [44, 74, -44, -28]],
        seed: 11,
    }),
];

export const gateGroups: readonly Group[] = [
    { key: 'always', list: always },
    {
        key: 'roof',
        list: [roof],
        flat: true,
        sinks: ({ x, z }) =>
            x > CAVE[0] - 1.2 && x < CAVE[1] + 1.2 && z > -4 && z < 4.5,
    },
    { key: 'arch in', list: [arch(CAVE[0] - 0.1)] },
    { key: 'arch out', list: [arch(CAVE[1] + 0.1)] },
    ...[36, 39.5, 43].map((x) => ({
        key: `gate ${x}`,
        list: [gate(x, -4.2, 1.9)],
    })),
    {
        key: 'tree',
        list: [
            leafy({ x: 48.6, z: -5 }, 4, 3),
            leafy({ x: 64.6, z: -9 }, 4, 5),
        ],
    },
];
