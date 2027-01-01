/** The side of the hill and its top: four ways out, a track with three forks, a rift, and the tree. */
import { ConeGeometry, TorusGeometry } from 'three';
import { newId } from '@/features/town/engine/batch';
import type { Placed } from '@/features/town/kit';
import type { Group } from '../../../street/chapter';
import { drawn, ground, own } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import { gorge } from './camp';
import { edgeOf, floorOf, grow } from './land';
import {
    boulder,
    lawn,
    patch,
    post,
    STONE,
    trail,
    WOOD,
    WOOD_DARK,
} from './parts';
import { BARK } from './plants';
import { EXITS, KNOTS, LOOKOUT, RIFT, TOP, TRACK, TREE } from './spots';

const GRASS = '#93b56c';
const lanes = Object.values(TRACK) as Area[];

/** Stumps to jump over, in the middle of the way. */
export const STUMPS = [
    { x: 60, z: -87.4 },
    { x: 53.5, z: -99 },
    { x: 53.5, z: -103.4 },
];
/** Wet leaves: whoever runs here slides. */
export const SLIPPERY: readonly Area[] = [[58, 62, -91, -89.4], TRACK.leaves];

const mud: Placed = drawn(
    ({ inked }) => {
        inked.cyl(2.5, 2.6, 0.03, '#7a5640', 0, 0, 0, {
            sides: 20,
            scale: [0.8, 1, 1.1],
        });
        inked.cyl(1.9, 1.9, 0.035, '#8f684e', 0.1, 0.004, 0.2, {
            sides: 18,
            scale: [0.8, 1, 1.1],
        });
        for (const [x, z] of [
            [-1, 1.4],
            [0.8, -1.6],
            [-0.4, 0.2],
        ])
            inked.cyl(0.16, 0.16, 0.04, '#a88266', x, 0.02, z, { sides: 10 });
    },
    [EXITS.mud.x, EXITS.mud.z],
);
/** Planks over a ditch, and a bell that nobody can pass without a sound. */
const bell: Placed = drawn(
    ({ inked }) => {
        for (let i = 0; i < 5; i++)
            inked.box(
                2,
                0.1,
                0.4,
                i % 2 ? WOOD : '#d99a66',
                0,
                0.02,
                -i * 0.44 - 0.2,
            );
        for (const side of [-1, 1])
            inked.cyl(0.09, 0.1, 2.3, WOOD_DARK, side * 1.1, 0, 0);
        inked.box(2.5, 0.16, 0.16, WOOD_DARK, 0, 2.26, 0);
        inked.cyl(0.14, 0.3, 0.4, '#f0b93f', 0, 1.72, 0, { sides: 14 });
        inked.add(new TorusGeometry(0.3, 0.035, 6, 18), '#d99a1f', {
            pos: [0, 1.73, 0],
            rot: [Math.PI / 2, 0, 0],
        });
        inked.blob(0.08, '#3a2430', 0, 1.64, 0, { facets: 1 });
        // The counter
        inked.box(0.62, 0.42, 0.14, '#3a2430', 1.1, 1.05, 0.12);
        inked.box(0.5, 0.3, 0.02, '#12302f', 1.1, 1.11, 0.2);
        // Nobody has come by today: 0
        inked.add(new TorusGeometry(0.07, 0.018, 6, 16), '#8dffe0', {
            pos: [1.1, 1.26, 0.215],
            scale: [0.8, 1.25, 1],
        });
    },
    [EXITS.bell.x, EXITS.bell.z - 0.6],
);
const wall: Placed = drawn(
    ({ inked, random }) => {
        for (let row = 0; row < 3; row++)
            for (let i = 0; i < 9; i++)
                inked.box(
                    0.62,
                    0.38,
                    0.6,
                    random() < 0.5 ? STONE : '#8f86a6',
                    i * 0.66 - 2.7 + (row % 2) * 0.3,
                    row * 0.38,
                    0,
                    { rot: [0, random(-0.08, 0.08), 0] },
                );
    },
    [EXITS.wall.x, EXITS.wall.z - 0.7],
);
/** A hill with a door for somebody who is not very tall. */
const burrow: Placed = drawn(
    ({ inked }) => {
        inked.blob(2, '#7fa65e', 0.9, 0.3, -0.2, {
            facets: 3,
            scale: [1, 0.95, 1.2],
        });
        inked.add(new TorusGeometry(0.72, 0.17, 7, 18), BARK, {
            pos: [-0.2, 0.66, 1.86],
            rot: [-0.12, -0.45, 0],
        });
        inked.cyl(0.66, 0.66, 0.1, '#1d1430', -0.22, 0.61, 1.84, {
            rot: [Math.PI / 2 - 0.12, 0, 0.45],
            sides: 18,
        });
    },
    [EXITS.burrow.x + 0.6, EXITS.burrow.z],
);

const track: Placed[] = [
    trail(
        [
            [60, -82],
            [60, -88],
            [60, -93.4],
        ],
        2,
    ),
    trail(
        [
            [67, -93.5],
            [60, -93.6],
            [53.6, -93.6],
        ],
        2,
    ),
    trail(
        [
            [53.5, -93],
            [53.5, -99],
            [53.4, -107.4],
        ],
        1.9,
    ),
    trail(
        [
            [66.5, -93.2],
            [66.5, -97],
            [66.5, -101],
        ],
        1.9,
    ),
    trail(
        [
            [50.4, -107.4],
            [54, -107.6],
            [57.6, -107.4],
        ],
        1.9,
    ),
    trail(
        [
            [50.5, -107],
            [50.5, -112],
            [50.5, -117.4],
        ],
        1.8,
    ),
    trail(
        [
            [57.5, -107],
            [57.5, -111],
            [57.5, -114.4],
        ],
        1.8,
    ),
    trail(
        [
            [50.4, -117.4],
            [54, -117.6],
            [57.6, -117.4],
        ],
        1.9,
    ),
    trail(
        [
            [50.5, -117],
            [50.5, -122],
            [50.5, -126.4],
        ],
        1.8,
    ),
    trail(
        [
            [57.5, -117],
            [57.5, -122],
            [58.6, -128],
            [59, -132.6],
        ],
        1.8,
    ),
    // One log over both ways: high enough on the left, and in your way on the right
    drawn(
        ({ inked }) => {
            inked.cyl(0.46, 0.52, 11, BARK, 0, 1.1 - 5.5, 0, {
                sides: 11,
                rot: [0, 0, Math.PI / 2 - 0.16],
            });
            for (const [x, y] of [
                [-3.4, 2.1],
                [0.2, 1.52],
                [3.3, 1.05],
            ])
                inked.blob(0.34, '#79a96a', x, y, 0.1, {
                    facets: 1,
                    scale: [1.5, 0.5, 1],
                });
        },
        [54, -111.4],
    ),
    // Behind it: thorns, and no way
    drawn(
        ({ inked, random }) => {
            for (let i = 0; i < 9; i++)
                inked.blob(
                    random(0.4, 0.62),
                    i % 2 ? '#4b8a5f' : '#3f7d5c',
                    random(-1.2, 1.2),
                    0.3,
                    random(-0.7, 0.5),
                    { facets: 2 },
                );
            for (let i = 0; i < 14; i++)
                inked.add(new ConeGeometry(0.05, 0.3, 5), '#d6578c', {
                    pos: [
                        random(-1.2, 1.2),
                        random(0.5, 0.95),
                        random(-0.5, 0.8),
                    ],
                    rot: [random(-1, 1), 0, random(-1, 1)],
                });
        },
        [57.5, -114.4],
        3,
    ),
    drawn(
        ({ inked, random }) => {
            for (let i = 0; i < 10; i++)
                inked.blob(
                    random(0.4, 0.7),
                    i % 2 ? STONE : '#8f86a6',
                    random(-1.3, 1.3),
                    0.3,
                    random(-0.6, 0.4),
                    { facets: 1 },
                );
        },
        [66.5, -101.5],
        5,
    ),
    // Red and yellow leaves on the one, flat stones on the other
    ...SLIPPERY.map(([x0, x1, z0, z1], n) =>
        drawn(
            ({ inked, random }) => {
                for (let i = 0; i < (x1 - x0) * (z1 - z0) * 4; i++)
                    inked.cyl(
                        0.17,
                        0.17,
                        0.015,
                        ['#d9793f', '#e0a63f', '#c9584c', '#b8863a'][i % 4],
                        random(x0 + 0.3, x1 - 0.3),
                        0.015 + (i % 5) * 0.006,
                        random(z0, z1),
                        {
                            sides: 5,
                            rot: [0, random(0, 6), 0],
                            scale: [1, 1, 0.6],
                        },
                    );
            },
            [0, 0],
            n + 2,
        ),
    ),
    drawn(({ inked, random }) => {
        for (let z = -119.6; z > -126.8; z -= 0.95)
            for (const side of [-0.55, 0.55])
                inked.cyl(
                    0.42,
                    0.46,
                    0.07,
                    side < 0 ? STONE : '#b9adc9',
                    57.5 + side + random(-0.1, 0.1),
                    0,
                    z + random(-0.1, 0.1),
                    { sides: 9 },
                );
    }),
];
const stumps = STUMPS.map(({ x, z }) =>
    drawn(
        (world) => {
            world.inked.box(3, 0.34, 0.5, BARK, 0, 0, 0);
            world.inked.cyl(0.24, 0.24, 0.1, '#e6bd88', -1.52, 0.05, 0, {
                rot: [0, 0, Math.PI / 2],
                sides: 12,
            });
        },
        [x, z],
    ),
);

const top: Placed[] = [
    ...lawn(TOP, GRASS),
    patch(TREE.x, TREE.z + 8.4, 11.5, 6.6, '#e3bd88'),
    own([TREE.x, TREE.z], { draw: () => {}, circles: [[0, 0, 2.9]] }),
    ...KNOTS.map(({ x, z }) =>
        own([x, z], {
            draw({ inked, ticks }) {
                const id = newId();
                inked.cyl(1.3, 1.55, 0.42, BARK, 0, 0, 0, { sides: 14, id });
                for (const a of [0.6, 2.2, 3.9, 5.3])
                    inked.blob(
                        0.5,
                        BARK,
                        Math.sin(a) * 1.35,
                        0.05,
                        Math.cos(a) * 1.3,
                        {
                            facets: 1,
                            id,
                            scale: [1.2, 0.6, 1],
                        },
                    );
                inked.cyl(1.16, 1.16, 0.03, '#c98d62', 0, 0.42, 0, {
                    sides: 14,
                });
                for (const r of [0.8, 0.45])
                    ticks.add(new TorusGeometry(r, 0.014, 4, 22), '#8a5240', {
                        pos: [0, 0.46, 0],
                        rot: [Math.PI / 2, 0, 0],
                    });
            },
            floors: [[-1.05, 1.05, -1.05, 1.05, 0.44]],
        }),
    ),
    boulder(46, -149, 0.8, 3),
    boulder(72.4, -151, 0.7, 4),
    boulder(70.8, -147, 0.5, 6),
];

/** Chapter 4: everything. */
export const hillGroups: readonly Group[] = [
    {
        key: 'always',
        list: [
            ...floorOf([10, 110, -190, -40], [RIFT]),
            ...lawn(LOOKOUT, GRASS),
            ...lanes.flatMap((lane) => lawn(lane, GRASS)),
            patch(64, -65, 8.6, 4.6),
            trail(
                [
                    [56, -65],
                    [53, -64.4],
                ],
                1.6,
            ),
            trail(
                [
                    [60.6, -67],
                    [59.6, -70.8],
                ],
                1.6,
            ),
            trail(
                [
                    [67.6, -67],
                    [69, -70.4],
                ],
                1.6,
            ),
            trail(
                [
                    [71, -65],
                    [77, -64.8],
                ],
                1.6,
            ),
            mud,
            bell,
            wall,
            burrow,
            post(56, -59.6),
            post(73, -59.6),
            boulder(62, -60, 0.7, 2),
            ...track,
            ...stumps,
            ...gorge(RIFT),
            ...top,
            ...edgeOf([LOOKOUT]),
            ...edgeOf(lanes),
            ...edgeOf([TOP]),
            ...grow([LOOKOUT, ...lanes], [34, 92, -133, -48], {
                seed: 41,
                bare: [
                    [57.5, 61.5, -76, -72],
                    [65, 73, -74, -72],
                    [80, 84, -68, -62],
                ],
            }),
            ...grow([TOP], [34, 84, -180, -145], {
                seed: 47,
                bare: [[48, 70, -172, -160]],
            }),
        ],
    },
];
/** The boss: only the top, over the clouds. */
export const topGroups: readonly Group[] = [
    {
        key: 'always',
        list: [
            ground(0, 120, -210, -100, {
                h: -5,
                walkable: false,
                color: '#b9a3d8',
            }),
            ...top,
            drawn(
                ({ inked, random }) => {
                    // The edge of the top, and clouds below it
                    for (let i = 0; i < 46; i++) {
                        const a = (i / 46) * Math.PI * 2;
                        inked.blob(
                            random(1, 1.7),
                            i % 2 ? '#9a7f95' : '#85708f',
                            Math.sin(a) * 16.6,
                            -1.2,
                            Math.cos(a) * 12,
                            { facets: 1 },
                        );
                    }
                    for (let i = 0; i < 60; i++) {
                        const a = random(0, 6.3);
                        const r = random(19, 42);
                        inked.blob(
                            random(1.6, 3.4),
                            ['#f3dcec', '#e6c8e6', '#d9b9e0'][i % 3],
                            Math.sin(a) * r,
                            -3.6,
                            Math.cos(a) * r * 0.8,
                            { facets: 2, scale: [1.6, 0.6, 1] },
                        );
                    }
                },
                [59, -155.5],
                9,
            ),
            ...edgeOf([TOP]),
            ...grow([TOP], [41, 77, -169, -142.5], {
                seed: 53,
                bare: [[48, 70, -172, -160]],
            }),
        ],
    },
];
