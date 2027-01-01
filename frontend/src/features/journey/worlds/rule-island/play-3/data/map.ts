/** The track around the playground, and where everybody stands. Once round is about ninety metres. */
import {
    CircleGeometry,
    ConeGeometry,
    TorusGeometry,
} from 'three';
import type { Box } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { C } from '@/features/town/kit/draw';
import { drawn, ground, own, solid } from '../../../../street/data/parts';
import type { Area, Spot } from '../../../../street/logic/spot';
import { outdoors } from '../../place/outdoors';
import { COLORS, hedge, lawn, ropes, ropesZ, tree } from '../../place/parts';

/** North, going east; east, going south; south, going west; west, going north. */
export const LANES: Record<'north' | 'east' | 'south' | 'west', Area> = {
    north: [1, 38.4, 5.5, 8.4],
    east: [33.8, 38.4, 5.5, 18.3],
    south: [1, 38.4, 14.8, 18.3],
    west: [1, 5.8, 5.5, 18.3],
};
export const INNER: Box = [5.8, 33.8, 8.4, 14.8, 0.8];

export const TEAM: Spot = { x: 3.2, z: 9.4 };
export const HANH: Spot = { x: 5.4, z: 8.2 };
export const BAO: Spot = { x: 1.9, z: 6.6 };
export const KIEN: Spot = { x: 4.7, z: 6 };
export const COACH: Spot = { x: 19.5, z: 11.4 };
export const LINE: Spot = { x: 4.6, z: 7 };

/** Where the orders are about something, along x on the way east. */
export const SHEEP: Area = [10.5, 15, 5.5, 8.4];
export const WET: Area = [20.5, 24.5, 5.5, 8.4];
export const TABLE: Spot = { x: 30.4, z: 5.9 };
/** East of this you have run past the water. */
export const PAST = 32.2;
export const POOL: Area = [33.8, 38.4, 9, 11.3];
export const WALL: Box = [33.8, 38.4, 12.7, 13.3, 2.2];
/** Bao takes over here. */
export const TAG: Spot = { x: 36.2, z: 11.8 };
export const TAGGED: Spot = { x: 37, z: 12.2 };
export const MUD: Area = [26.9, 32.9, 14.8, 18.3];
export const BLOCKS: readonly Spot[] = [32, 30.9, 29.8, 28.7, 27.6].map(
    (x) => ({ x, z: 16.5 }),
);
export const CHAT: Spot = { x: 33.9, z: 16.5 };
/** Bu goes on here. */
export const SECOND: Spot = { x: 25.9, z: 16.6 };
/** Two places on the way back. What stands in which changes when you run again. */
export const SLOTS: readonly Area[] = [
    [18.8, 24, 14.8, 18.3],
    [11.4, 16.6, 14.8, 18.3],
];
export const BELL: Spot = { x: 8.4, z: 15.3 };
export const GATE: Box = [1, 5.8, 11.9, 12.1, 1.3];
export const LAST: Spot = { x: 3.4, z: 10.6 };
export const FLAG: Spot = { x: 3.4, z: 6.3 };

/** Everybody along the fence watches both hands. */
export const CROWD: readonly (Spot & { face: number })[] = [
    { x: 9, z: 9.6, face: Math.PI },
    { x: 14.6, z: 9.8, face: Math.PI },
    { x: 24.8, z: 9.7, face: Math.PI },
    { x: 31, z: 9.9, face: Math.PI },
    { x: 33.1, z: 18, face: -1.2 },
    { x: 22, z: 13.6, face: 0 },
    { x: 13.4, z: 13.4, face: 0 },
    { x: 8, z: 12.4, face: -1.6 },
];

const DIRT = '#e5a777';
const lane = (area: Area) => {
    const [x0, x1, z0, z1] = area;
    return drawn(({ ticks }) => {
        ticks.box(
            x1 - x0,
            0.004,
            z1 - z0,
            DIRT,
            (x0 + x1) / 2,
            0.008,
            (z0 + z1) / 2,
        );
    });
};
const dashes = drawn(({ ticks }) => {
    for (let x = 7; x < 33; x += 1.6) {
        ticks.box(0.8, 0.004, 0.06, C.paper, x, 0.014, 6.95);
        if (x < 26) ticks.box(0.8, 0.004, 0.06, C.paper, x, 0.014, 16.55);
    }
    // The line where it begins and ends
    for (let i = 0; i < 9; i++)
        for (const row of [0, 1])
            ticks.box(
                0.22,
                0.005,
                0.33,
                (i + row) % 2 ? C.ink : C.paper,
                5.5 + row * 0.22,
                0.016,
                5.7 + i * 0.33,
            );
});

const add: readonly Placed[] = [
    ...Object.values(LANES).map(lane),
    dashes,
    lawn([7, 32.6, 9, 14.2], 40, 21),
    ropes(5.8, 33.8, 8.5),
    ropes(5.8, 33.8, 14.7),
    ropesZ(5.9, 8.5, 14.7),
    ropesZ(33.7, 8.5, 14.7),
    solid(INNER[0], INNER[1], INNER[2], INNER[3], INNER[4]),
    hedge([0.6, 38.7, 5, 5.4]),
    hedge([0.6, 38.7, 18.4, 18.8]),
    hedge([0.5, 0.9, 5.2, 18.6]),
    hedge([38.5, 38.9, 5.2, 18.6]),
    // Wet floor, with a yellow sign
    drawn(
        ({ ticks, inked }) => {
            for (const [x, z, r] of [
                [-1.3, 0.3, 0.8],
                [-0.2, -0.6, 0.95],
                [0.6, 0.5, 0.9],
                [1.4, -0.4, 0.7],
                [-1, -1, 0.5],
            ]) {
                ticks.add(new CircleGeometry(r, 22), '#8fd3ea', {
                    pos: [x, 0.02, z],
                    rot: [-Math.PI / 2, 0, 0],
                });
                ticks.add(new CircleGeometry(r * 0.5, 16), '#d8f3fb', {
                    pos: [x - r * 0.2, 0.024, z - r * 0.2],
                    rot: [-Math.PI / 2, 0, 0],
                });
            }
            inked.add(new ConeGeometry(0.3, 0.75, 4), C.sun, {
                pos: [-1.9, 0.38, -1.2],
                rot: [0, Math.PI / 4, 0],
            });
        },
        [(WET[0] + WET[1]) / 2, 7],
    ),
    // Cups on a table
    own([TABLE.x, TABLE.z - 0.1], {
        draw({ inked }) {
            inked.box(1.7, 0.07, 0.55, C.paper, 0, 0.7, 0);
            inked.box(1.72, 0.35, 0.02, '#8fb7e6', 0, 0.36, 0.28);
            for (const x of [-0.75, 0.75])
                inked.box(0.07, 0.7, 0.45, C.wood, x, 0, 0);
            for (let i = 0; i < 5; i++)
                inked.cyl(
                    0.07,
                    0.055,
                    0.15,
                    '#8fd3ea',
                    -0.6 + i * 0.3,
                    0.77,
                    0.06,
                    { sides: 10 },
                );
        },
        boxes: [[-0.85, 0.85, -0.25, 0.25, 0.8]],
    }),
    // Water to wade through
    drawn(({ inked, ticks }) => {
        const [x0, x1, z0, z1] = POOL;
        ticks.box(
            x1 - x0,
            0.005,
            z1 - z0,
            '#6ec6df',
            (x0 + x1) / 2,
            0.02,
            (z0 + z1) / 2,
        );
        for (let i = 0; i < 9; i++)
            ticks.box(
                0.7,
                0.005,
                0.05,
                COLORS.foam,
                x0 + 0.6 + (i % 3) * 1.5,
                0.028,
                z0 + 0.4 + Math.floor(i / 3) * 0.75,
            );
        for (const z of [z0, z1])
            inked.box(x1 - x0, 0.14, 0.16, COLORS.stone, (x0 + x1) / 2, 0, z);
    }),
    solid(WALL[0], WALL[1], WALL[2], WALL[3], WALL[4]),
    // Mud, where the blocks come up and go down
    drawn(({ ticks }) => {
        const [x0, x1, z0, z1] = MUD;
        ticks.box(
            x1 - x0,
            0.005,
            z1 - z0,
            '#8a6248',
            (x0 + x1) / 2,
            0.02,
            (z0 + z1) / 2,
        );
        for (let i = 0; i < 12; i++)
            ticks.add(
                new CircleGeometry(0.16 + (i % 3) * 0.08, 12),
                '#a37a5c',
                {
                    pos: [
                        x0 + 0.5 + ((i * 1.37) % 5.2),
                        0.026,
                        z0 + 0.4 + ((i * 0.83) % 2.8),
                    ],
                    rot: [-Math.PI / 2, 0, 0],
                },
            );
    }),
    // The bell stands on a post by the last corner
    own([BELL.x, BELL.z - 0.3], {
        draw({ inked }) {
            inked.cyl(0.07, 0.09, 1.5, C.wood, -0.3, 0, 0, { sides: 8 });
            inked.box(0.7, 0.09, 0.1, C.wood, 0, 1.45, 0);
        },
        circles: [[-0.3, 0, 0.1]],
    }),
    // What children play on when nobody races
    own([12, 11.4], {
        draw({ inked }) {
            for (const side of [-1, 1])
                inked.tube(
                    [
                        [side * 1.5, 0, 0.5],
                        [side * 1.5, 2, 0],
                        [side * 1.5, 0, -0.5],
                    ],
                    0.06,
                    C.red,
                );
            inked.box(3.1, 0.09, 0.09, C.red, 0, 2, 0);
            for (const x of [-0.6, 0.6]) {
                for (const dx of [-0.2, 0.2])
                    inked.box(0.02, 1.4, 0.02, C.steel, x + dx, 0.55, 0);
                inked.box(0.5, 0.06, 0.24, C.wood, x, 0.5, 0);
            }
        },
    }),
    own([27.4, 11.4], {
        draw({ inked }) {
            inked.box(0.9, 0.1, 2.6, C.sun, 0, 0.75, 0, { rot: [0.5, 0, 0] });
            inked.box(0.9, 1.4, 0.7, C.blue, 0, 0, -1.3);
            inked.add(new TorusGeometry(0.5, 0.07, 6, 16), C.teal, {
                pos: [1.8, 0.5, 0],
            });
        },
    }),
    tree(8.6, 11.2, 0.55, true, 4),
    tree(31.2, 12.4, 0.55, false, 6),
    ground(-0.3, 0, 5, 19, { color: '#a5d587' }),
];

/** Shut, as walls for your feet. Bao goes his own way. */
export const mudSolid: Box = [MUD[0], MUD[1], MUD[2], MUD[3], 0.5];
export const map = outdoors({
    add,
    at: { ...TEAM, face: 0.2, yaw: 0 },
    play: true,
    door: false,
    intro: {
        from: { x: 30, y: 9, z: 27 },
        at: { x: 17, y: 1, z: 9 },
        face: 2.9,
    },
});
