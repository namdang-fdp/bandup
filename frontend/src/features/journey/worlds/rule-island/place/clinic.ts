/** The clinic from inside, with its garden. It stands where it is seen from the square. */
import { ConeGeometry, SphereGeometry, TorusGeometry } from 'three';
import type { Box } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import type { Place } from '@/features/town/engine/walk';
import type { Group, StreetMap } from '../../../street/chapter';
import {
    drawn,
    ground,
    own,
    solid,
    wallX,
    wallZ,
} from '../../../street/data/parts';
import type { Area, Spot } from '../../../street/logic/spot';
import { MORNING } from './outdoors';
import {
    COLORS,
    drawHorn,
    hedge,
    lawn,
    sea,
    stones,
    towerOutside,
    tree,
    bench,
} from './parts';
import { TOWER } from './spots';

export const HOUSE: Area = [15.8, 33, -17, -4.9];
/** The low wall between the waiting room and the beds. You go around its west end. */
export const PARTITION = { z: -10.5, from: 18.5 };
export const FRONT_DOOR: Spot = { x: 24.4, z: -4.9 };
export const BACK_DOOR: Spot = { x: 31, z: -17 };
export const GARDEN: Area = [15.8, 38, -26, -17.2];
/** The gate in the fence, behind the back door. */
export const GATE: Spot = { x: 31, z: -19 };
export const DESK: Area = [18.9, 21.5, -8.7, -7.7];
/** A bell on a small table: who walks between it and the wall rings it. */
export const DESK_BELL: Spot = { x: 20.2, z: -9.6 };
export const BEDS = [19.7, 23.5, 27.3] as const;
/** Boards that squeak, all across the way along the beds. */
export const BOARDS: Area = [24.6, 26.4, -13.9, -10.6];
export const TABLE: Area = [28.7, 30.5, -9, -8.2];
export const BASKET: Spot = { x: 26.9, z: -6 };
/** You stand here. */
export const SHELF: readonly Spot[] = [
    { x: 16.4, z: -15.9 },
    { x: 17.3, z: -15.9 },
    { x: 18.2, z: -15.9 },
];
export const RADIO: Spot = { x: 21.6, z: -15.9 };
export const CURTAIN: Spot = { x: 25.4, z: -15.9 };
export const CUPS: readonly Spot[] = [
    { x: 32, z: -9.5 },
    { x: 32, z: -8.2 },
    { x: 32, z: -6.9 },
];

const WALL = '#fff3e4';
const MINT = '#bfe3d3';
const [X0, X1, Z0, Z1] = HOUSE;

/** Squares in two colours. */
const tiles = ([x0, x1, z0, z1]: Area, color: string) =>
    drawn(({ ticks }) => {
        for (let i = 0; x0 + i * 0.9 < x1 - 0.1; i++)
            for (let j = 0; z0 + j * 0.9 < z1 - 0.1; j++)
                if ((i + j) % 2)
                    ticks.box(
                        Math.min(0.9, x1 - x0 - i * 0.9),
                        0.004,
                        Math.min(0.9, z1 - z0 - j * 0.9),
                        color,
                        x0 + i * 0.9 + 0.45,
                        0.005,
                        z0 + j * 0.9 + 0.45,
                    );
    });
const windowIn = (x: number, z: number, w = 1.5) =>
    drawn(
        ({ inked, glow }) => {
            inked.box(w + 0.2, 1.3, 0.1, '#e8c9a8', 0, 0.95, 0);
            glow.box(w, 1.1, 0.06, '#cfeaf5', 0, 1.05, 0.05);
            inked.box(0.06, 1.1, 0.1, '#e8c9a8', 0, 1.05, 0.06);
        },
        [x, z],
    );
const bed = (x: number, color: string): Placed =>
    own([x, -15.5], {
        draw({ inked }) {
            for (const [dx, dz] of [
                [-0.55, -1.1],
                [0.55, -1.1],
                [-0.55, 1.1],
                [0.55, 1.1],
            ])
                inked.cyl(0.05, 0.05, 0.4, '#8ea5b8', dx, 0, dz, { sides: 8 });
            inked.box(1.3, 0.14, 2.4, '#dfe8ee', 0, 0.26, 0);
            inked.box(1.24, 0.16, 2.3, C.paper, 0, 0.38, 0);
            inked.box(1.3, 0.7, 0.1, '#8ea5b8', 0, 0.3, -1.22);
            inked.box(0.8, 0.16, 0.45, '#eaf4fb', 0, 0.5, -0.85, {
                rot: [0.15, 0, 0],
            });
            inked.box(1.32, 0.12, 0.9, color, 0, 0.5, 0.68);
        },
        boxes: [[-0.68, 0.68, -1.25, 1.2, 0.7]],
    });

const inside: readonly Placed[] = [
    ground(X0, X1, PARTITION.z, Z1, { color: '#e9c79f' }),
    ground(X0, X1, Z0, PARTITION.z, { color: '#eef3ee' }),
    tiles([X0, X1, Z0, PARTITION.z], '#d5e8dd'),
    drawn(({ ticks }) => {
        for (let z = PARTITION.z + 0.5; z < Z1; z += 0.55)
            ticks.box(
                X1 - X0,
                0.004,
                0.022,
                '#c79d70',
                (X0 + X1) / 2,
                0.005,
                z,
            );
    }),
    // The boards that squeak, a little higher and darker than the rest
    drawn(({ inked }) => {
        const [x0, x1, z0, z1] = BOARDS;
        for (let i = 0; i < 5; i++)
            inked.box(
                (x1 - x0) / 5 - 0.05,
                0.035,
                z1 - z0,
                i % 2 ? '#b07a4e' : '#c08a5a',
                x0 + ((i + 0.5) * (x1 - x0)) / 5,
                0,
                (z0 + z1) / 2,
                { rot: [0, i % 2 ? 0.006 : -0.006, 0] },
            );
    }),
    wallZ(X0 - 0.1, Z0, Z1, 2.3, WALL),
    wallZ(X1 + 0.1, Z0, Z1, 2.3, WALL),
    wallX(PARTITION.from, X1, PARTITION.z, 0.95, MINT),
    bed(BEDS[0], '#f0a58f'),
    bed(BEDS[1], '#b59ad8'),
    bed(BEDS[2], '#8fb7e6'),
    // The desk of the clinic, with a few papers
    own([(DESK[0] + DESK[1]) / 2, (DESK[2] + DESK[3]) / 2], {
        draw({ inked }) {
            const [w, d] = [DESK[1] - DESK[0], DESK[3] - DESK[2]];
            inked.box(w, 0.85, d, MINT, 0, 0, 0);
            inked.box(w + 0.16, 0.08, d + 0.16, C.wood, 0, 0.85, 0);
            inked.box(0.35, 0.02, 0.28, C.paper, -0.5, 0.93, 0.1, {
                rot: [0, 0.3, 0],
            });
            inked.box(0.3, 0.24, 0.05, '#8ea5b8', 0.55, 0.93, 0);
        },
        boxes: [
            [(DESK[0] - DESK[1]) / 2, (DESK[1] - DESK[0]) / 2, -0.5, 0.5, 0.95],
        ],
    }),
    own([DESK_BELL.x, DESK_BELL.z], {
        draw({ inked }) {
            inked.cyl(0.2, 0.2, 0.04, C.wood, 0, 0.5, 0, { sides: 14 });
            inked.cyl(0.03, 0.05, 0.5, C.wood, 0, 0, 0, { sides: 8 });
            inked.cyl(0.16, 0.16, 0.03, C.wood, 0, 0, 0, { sides: 12 });
        },
        circles: [[0, 0, 0.16]],
    }),
    // Ms. Yen's table: an old microphone and her paper
    own([(TABLE[0] + TABLE[1]) / 2, (TABLE[2] + TABLE[3]) / 2], {
        draw({ inked }) {
            const [w, d] = [TABLE[1] - TABLE[0], TABLE[3] - TABLE[2]];
            inked.box(w, 0.08, d, C.wood, 0, 0.72, 0);
            for (const a of [-1, 1])
                for (const b of [-1, 1])
                    inked.box(
                        0.08,
                        0.72,
                        0.08,
                        C.wood,
                        a * (w / 2 - 0.08),
                        0,
                        b * (d / 2 - 0.08),
                    );
            inked.cyl(0.13, 0.15, 0.05, C.ink, 0.5, 0.8, 0, { sides: 12 });
            inked.cyl(0.02, 0.02, 0.3, C.steel, 0.5, 0.84, 0, { sides: 6 });
            inked.add(new SphereGeometry(0.1, 12, 8), C.steel, {
                pos: [0.5, 1.2, 0],
                scale: [1, 1.3, 1],
            });
            inked.box(0.34, 0.015, 0.42, C.paper, -0.35, 0.8, 0.05, {
                rot: [0, -0.2, 0],
            });
        },
        boxes: [
            [
                (TABLE[0] - TABLE[1]) / 2,
                (TABLE[1] - TABLE[0]) / 2,
                -0.4,
                0.4,
                0.85,
            ],
        ],
    }),
    // A shelf for bandages over the whole corner
    own([17.3, -16.7], {
        draw({ inked }) {
            inked.box(2.9, 0.85, 0.5, MINT, 0, 0, 0);
            inked.box(3, 0.06, 0.6, C.paper, 0, 0.85, 0);
            inked.box(2.9, 0.5, 0.25, MINT, 0, 1.5, -0.1);
            inked.box(0.12, 0.36, 0.03, C.red, 0, 1.58, 0.04);
            inked.box(0.36, 0.12, 0.03, C.red, 0, 1.7, 0.045);
        },
        boxes: [[-1.5, 1.5, -0.3, 0.3, 0.9]],
    }),
    own([21.6, -16.7], {
        draw({ inked }) {
            inked.box(0.7, 0.7, 0.5, C.wood, 0, 0, 0);
            inked.box(0.55, 0.34, 0.25, C.red, 0, 0.7, 0);
            inked.cyl(0.11, 0.11, 0.03, C.cream, -0.12, 0.76, 0.13, {
                rot: [Math.PI / 2, 0, 0],
                sides: 14,
            });
            inked.cyl(0.012, 0.012, 0.35, C.steel, 0.2, 1.04, 0, {
                rot: [0, 0, -0.4],
                sides: 5,
            });
        },
        boxes: [[-0.35, 0.35, -0.3, 0.25, 0.9]],
    }),
    // Cups for who is thirsty
    own([32.65, -8.2], {
        draw({ inked }) {
            inked.box(0.55, 0.8, 3.7, C.butter, 0, 0, 0);
            inked.box(0.65, 0.06, 3.8, C.wood, 0, 0.8, 0);
        },
        boxes: [[-0.3, 0.3, -1.9, 1.9, 0.9]],
    }),
    bench(18, -5.5),
    bench(30.4, -5.5),
    own([BASKET.x, BASKET.z + 0.35], {
        draw({ inked }) {
            inked.cyl(0.34, 0.26, 0.36, '#d9a066', 0, 0, 0, { sides: 12 });
        },
        circles: [[0, 0, 0.3]],
    }),
];
/** The back wall, between two gaps: the door to the garden. */
const backWall: readonly Placed[] = [
    wallX(X0 - 0.2, BACK_DOOR.x - 0.75, Z0 - 0.1, 2.5, WALL),
    wallX(BACK_DOOR.x + 0.75, X1 + 0.2, Z0 - 0.1, 2.5, WALL),
    windowIn(CURTAIN.x, Z0 + 0.06),
    windowIn(28.9, Z0 + 0.06, 1),
    drawn(
        ({ inked }) => {
            inked.box(1.7, 0.3, 0.3, WALL, 0, 2.2, 0);
            for (const side of [-1, 1])
                inked.box(0.14, 2.2, 0.34, C.wood, side * 0.76, 0, 0);
        },
        [BACK_DOOR.x, Z0 - 0.1],
    ),
];
const front: readonly Placed[] = [
    wallX(X0 - 0.2, FRONT_DOOR.x - 0.8, Z1 + 0.1, 2.9, WALL),
    wallX(FRONT_DOOR.x + 0.8, X1 + 0.2, Z1 + 0.1, 2.9, WALL),
    drawn(
        ({ inked, glow }) => {
            inked.box(2, 0.8, 0.3, WALL, 0, 2.15, 0.1);
            for (const side of [-1, 1])
                inked.box(0.18, 2.2, 0.4, C.wood, side * 0.86, 0, 0.1);
            inked.add(new SphereGeometry(0.26, 12, 8), C.leaf, {
                pos: [0, 2.6, 0.32],
                scale: [0.62, 1, 0.2],
                rot: [0, 0, -0.6],
            });
            for (const dx of [-6.4, -4, 4, 6.4]) {
                inked.box(1.3, 1.3, 0.1, '#e8c9a8', dx, 0.85, 0.2);
                glow.box(1.05, 1.05, 0.08, '#ffe9b4', dx, 0.97, 0.24);
            }
        },
        [FRONT_DOOR.x, Z1],
    ),
    // The sign that asks for quiet
    drawn(
        ({ inked, ticks }) => {
            inked.box(0.95, 0.75, 0.06, C.paper, 0, 1.05, 0);
            for (let i = 0; i < 4; i++)
                ticks.box(
                    0.66 - (i % 2) * 0.16,
                    0.035,
                    0.01,
                    C.ink,
                    0,
                    1.18 + i * 0.13,
                    0.04,
                );
        },
        [FRONT_DOOR.x + 1.5, Z1 + 0.24],
    ),
];
const roof: readonly Placed[] = [
    drawn(
        ({ inked }) => {
            const [w, d] = [X1 - X0, Z1 - Z0];
            inked.box(w + 0.9, 0.3, d + 0.9, '#d9694f', 0, 2.95, 0);
            inked.box(w - 1, 0.5, d - 1, '#c95b44', 0, 3.25, 0);
            inked.box(w - 4, 0.5, d - 3.4, '#d9694f', 0, 3.75, 0);
        },
        [(X0 + X1) / 2, (Z0 + Z1) / 2],
    ),
];

const outside: readonly Placed[] = [
    ...sea(),
    ground(14, 38, -4.9, 0.4, { color: COLORS.stone }),
    stones([14, 38, -4.7, 0.3]),
    hedge([14, 38, 0.1, 0.5]),
    solid(13.9, 14.1, -4.9, 0.4, 1),
    solid(37.9, 38.1, -4.9, 0.4, 1),
    ground(33.2, 38, -17, -4.9, { color: '#a5d587' }),
    ground(12, 15.6, -26, -4.9, { color: '#a5d587' }),
    solid(13.9, 15.8, -5.1, -4.9, 1),
    solid(33, 38, -5.1, -4.9, 1),
    // The garden
    ground(GARDEN[0], GARDEN[1], GARDEN[2], HOUSE[2], { color: '#a5d587' }),
    lawn([17, 37, -25.4, -19.8], 60, 12),
    hedge([15.8, GATE.x - 0.85, -19.15, -18.85]),
    hedge([GATE.x + 0.85, 38, -19.15, -18.85]),
    hedge([15.8, 38, -26.1, -25.8]),
    hedge([15.6, 15.9, -26, -17.2]),
    hedge([37.8, 38.1, -26, -17.2]),
    solid(33, 38, -17.3, -17, 1),
    drawn(
        ({ inked }) => {
            for (const side of [-1, 1]) {
                inked.cyl(0.09, 0.1, 1.15, C.wood, side * 0.84, 0, 0, {
                    sides: 8,
                });
                inked.add(new ConeGeometry(0.14, 0.18, 8), C.red, {
                    pos: [side * 0.84, 1.24, 0],
                });
            }
        },
        [GATE.x, GATE.z],
    ),
    tree(18.4, -23.8, 0.9, true, 3),
    tree(36.2, -23.6, 1, false, 4),
    own([24, -24], {
        draw(world) {
            const { inked } = world;
            inked.cyl(0.7, 0.75, 0.4, COLORS.stone, 0, 0, 0, { sides: 14 });
            inked.cyl(0.58, 0.58, 0.04, COLORS.sea, 0, 0.38, 0, { sides: 14 });
            inked.add(new TorusGeometry(0.64, 0.07, 6, 18), COLORS.stone, {
                pos: [0, 0.42, 0],
                rot: [Math.PI / 2, 0, 0],
            });
        },
        circles: [[0, 0, 0.75]],
    }),
    // A loudspeaker in front of the house
    own([21.6, -2.2], {
        draw(world) {
            world.inked.cyl(0.06, 0.09, 2.6, '#8d8496', 0, 0, 0, { sides: 8 });
            drawHorn(world, 0, 2.7, 0, { s: 1.1, turn: 0.3 });
        },
        circles: [[0, 0, 0.16]],
    }),
    // Far away, over the roofs
    towerOutside({ x: TOWER.x, z: TOWER.z - 4 }),
];

export function clinic({
    at,
    add = [],
}: {
    at: Place['spawn'];
    add?: readonly Placed[];
}): StreetMap {
    const within = ({ x, z }: Spot) =>
        x > X0 && x < X1 && z < Z1 + 0.15 && z > Z0 - 0.2;
    const groups: readonly Group[] = [
        { key: 'always', list: [...outside, ...inside, ...add] },
        { key: 'front', list: front, sinks: ({ z }) => z < Z1 + 0.15 },
        { key: 'back', list: backWall, sinks: ({ z }) => z < Z0 },
        {
            key: 'roof',
            list: roof,
            sinks: (you) => within(you) || you.z < Z0,
            flat: true,
        },
    ];
    return {
        place: toPlace(
            groups.flatMap(({ list }) => list),
            at,
        ),
        groups,
        rooms: [],
        roofs: [],
        toys: [],
        puddles: [[-50, -50, 0.5]],
        sheets: [],
        crates: [],
        lamps: [{ x: -50, z: -50 }],
        shines: [],
        middle: -11,
        dry: true,
        mood: MORNING,
        intro: {
            from: { x: 20, y: 5.5, z: 7 },
            at: { x: 24.4, y: 1.6, z: -5 },
            face: Math.PI,
        },
    };
}
/** Shut, as walls for your feet. */
export const shutFront: Box = [
    FRONT_DOOR.x - 0.8,
    FRONT_DOOR.x + 0.8,
    -5,
    -4.7,
    2,
];
export const shutBack: Box = [
    BACK_DOOR.x - 0.8,
    BACK_DOOR.x + 0.8,
    -17.2,
    -16.95,
    2,
];
export const shutGate: Box = [
    GATE.x - 0.9,
    GATE.x + 0.9,
    GATE.z - 0.1,
    GATE.z + 0.1,
    1,
];
