/** The top of the tower, the way down, and the pier. */
import { ConeGeometry, TorusGeometry } from 'three';
import type { Box } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { C } from '@/features/town/kit/draw';
import { drawn, ground, own, solid } from '../../../../street/data/parts';
import type { Area, Spot } from '../../../../street/logic/spot';
import { boat, COLORS, planks, ropes, ropesZ, stones } from '../../place/parts';
import { machineSolid, STEP, TOP_Y, tower, UP, WIDE } from '../../place/tower';

export const START: Spot = { x: 74, z: 3.6 };
/** Where you can be in the first two rounds. */
export const ARENA: Area = [65, 83, -3.4, 8.4];
/** Three carpets, always in the same places. */
export const RUGS: readonly Spot[] = [
    { x: 68.4, z: 1.2 },
    { x: 74, z: 5.6 },
    { x: 79.6, z: 1.2 },
];
export const RUG = 1.35;

export const DRUMS: readonly Spot[] = [
    { x: 69, z: 2.4 },
    { x: 79, z: 2.4 },
];
/** Across the whole floor. Only in the air you come over. */
export const GAP: Box = [73.5, 74.5, -3.6, 8.7, TOP_Y + 0.4];
export const ROPES: readonly Spot[] = [
    { x: 72.6, z: -1 },
    { x: 72.6, z: 6 },
];
export const BESIDE: Spot = { x: 70.4, z: 2.6 };
export const SHIELDS: readonly Spot[] = [
    { x: 71, z: 3.4 },
    { x: 77, z: 3.4 },
];

/** A corner on the floor below, next to a sheep, for who has lost. */
export const CORNER: Spot = { x: 52.6, z: 0.6 };
export const COMPANION: Spot = { x: 53.7, z: 0.9 };

/* Down */

export const RAIL: Spot = { x: 64.5, z: -0.7 };
export const LANDED: Spot = { x: 57.2, z: -0.4 };
/** The step that breaks. */
export const BROKEN = 61.4;
export const ROPE: Spot = { x: 48.8, z: -2.6 };
export const BELOW: Spot = { x: 41.2, z: -2.4 };
/** Pots lie here. */
export const POTS: Area = [42.4, 47.6, -1.3, 1.3];
export const COINS: readonly Spot[] = [
    { x: 39.4, z: 0.4 },
    { x: 37.8, z: -0.7 },
    { x: 36.2, z: 0.7 },
    { x: 34.9, z: -0.2 },
];
export const PAST_COINS = 33.4;
export const WINDOWS = {
    hanh: { x: 66.4, z: -2.6 },
    kien: { x: 51.4, z: -3.2 },
    bao: { x: 40.6, z: -3.2 },
} as const;

export const PIER: Area = [-20, -7, -4, 4.4];
export const CROSSING: Area = [-7, 0, -1.4, 1.4];
/** He comes to a stop here, and the horn does not. */
export const HIS_END: Spot = { x: -16.4, z: 0.6 };
export const SPLASH: Spot = { x: -18.6, z: 6.4 };
export const BOARD: Spot = { x: -14.2, z: -2.6 };
export const CIRCLE = {
    yen: { x: -14.4, z: 1.9 },
    kien: { x: -12.6, z: -0.9 },
    hanh: { x: -12.2, z: 1.2 },
    bao: { x: -13, z: 2.9 },
} as const;

/** The boat to Detective Town, far from everything, in the evening. */
export const SHIP: Spot = { x: -60, z: 30 };
export const DECK: Spot = { x: SHIP.x + 2.1, z: SHIP.z + 0.55 };

const pots = drawn(
    ({ inked, random }) => {
        for (let i = 0; i < 13; i++) {
            const x = 42.6 + i * 0.38;
            // On every step one or two
            const step = Math.floor((x - 42) / 0.5) + 1;
            inked.cyl(
                0.24,
                0.2,
                0.26,
                i % 2 ? '#8d8496' : '#d98352',
                x,
                2 * UP + step * 0.25,
                random(-0.9, 0.9),
                {
                    sides: 12,
                    rot: [random(-0.3, 0.3), 0, random(-0.3, 0.3)],
                },
            );
        }
    },
    [0, 0],
    4,
);
/** In the gap between the second floor's halves: planks, this time for good. */
const add: readonly Placed[] = [
    solid(
        machineSolid[0],
        machineSolid[1],
        machineSolid[2],
        machineSolid[3],
        TOP_Y + 3,
    ),
    pots,
    // A rope in the window of the fourth floor
    drawn(
        ({ inked }) => {
            inked.tube(
                [
                    [0, 3 * UP + 2.6, 0],
                    [-0.2, 3 * UP + 1.1, 0.1],
                    [-1.6, 3 * UP + 0.6, 0.1],
                ],
                0.06,
                '#f0dcb4',
            );
            inked.add(new TorusGeometry(0.2, 0.05, 6, 14), COLORS.gold, {
                pos: [0, 3 * UP + 2.6, 0],
            });
        },
        [ROPE.x - 0.5, ROPE.z],
    ),
    // Over the water to the pier
    ground(...CROSSING, { color: COLORS.plank }),
    planks(CROSSING),
    ropes(-6.8, -0.2, -1.5),
    ropes(-6.8, -0.2, 1.5),
    ground(...PIER, { color: COLORS.plank }),
    planks(PIER),
    stones([-20, -19.2, -4, 4.4]),
    ropes(PIER[0], PIER[1], PIER[2] - 0.1),
    ropes(PIER[0], PIER[1], PIER[3] + 0.1),
    ropesZ(PIER[0] - 0.1, PIER[2], PIER[3]),
    solid(-7.2, -7, -4, -1.4, 1),
    solid(-7.2, -7, 1.4, 4.4, 1),
    solid(-0.3, 0, -4, -1.3, 1),
    solid(-0.3, 0, 1.3, 4, 1),
    drawn(({ inked }) => {
        // Water around the pier
        inked.box(42, 0.1, 40, COLORS.sea, -24, -1.25, 0);
        inked.box(60, 0.1, 60, '#33406e', SHIP.x, -1.2, SHIP.z);
    }),
    // Mr. Kien's board
    own([BOARD.x, BOARD.z - 0.5], {
        draw({ inked }) {
            for (const side of [-1, 1])
                inked.cyl(0.07, 0.09, 2.1, C.wood, side * 1.25, 0, 0, {
                    sides: 8,
                });
            inked.box(2.7, 1.35, 0.1, C.wood, 0, 0.65, 0);
            inked.box(2.45, 1.12, 0.06, '#2f5a4c', 0, 0.76, 0.05);
        },
        boxes: [[-1.35, 1.35, -0.12, 0.12, 2]],
    }),
    // The evening boat
    boat(SHIP.x, SHIP.z),
    ground(SHIP.x - 3, SHIP.x + 3, SHIP.z - 1, SHIP.z + 1, {
        h: 0.27,
        walkable: false,
        color: C.paper,
    }),
    // An old theatre on the other shore
    drawn(
        ({ inked, glow }) => {
            inked.box(7, 4, 2, '#54447c', 0, -1, 0);
            inked.add(new ConeGeometry(4.6, 2, 4), '#3f3262', {
                pos: [0, 4, 0],
                rot: [0, Math.PI / 4, 0],
                scale: [1.1, 1, 0.5],
            });
            for (const x of [-2.4, -0.8, 0.8, 2.4])
                glow.box(0.8, 1.5, 0.1, '#ffd98a', x, 0.7, 1.02);
            inked.box(22, 1, 3, '#3a3160', 0, -1.6, -0.4);
            for (const [x, h] of [
                [-8, 2.2],
                [-5.4, 2.9],
                [5.6, 2.5],
                [8.2, 1.9],
            ]) {
                inked.box(2, h, 1.6, '#4a3d72', x, -0.8, -0.6);
                glow.box(0.4, 0.5, 0.05, '#ffd98a', x, h * 0.4, 0.22);
            }
        },
        [SHIP.x + 6, SHIP.z - 17],
    ),
];

export const map = tower({
    at: { ...START, face: Math.PI, yaw: 0 },
    add,
    through: true,
    intro: {
        from: { x: 74, y: TOP_Y + 6.4, z: 17 },
        at: { x: 74, y: TOP_Y + 2.6, z: -5 },
        face: Math.PI,
    },
});
/** No way down before he runs. */
export const stay: Box = [63.9, 64.2, -1.4, 1.4, TOP_Y + 1];
/** And none back up to the top. */
export const roomEnd = (i: number) => i * STEP + WIDE;
