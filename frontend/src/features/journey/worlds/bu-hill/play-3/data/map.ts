/** Chapter 3: the yard at the foot of the hill, full of things to hide behind. And the inside of the truck, a stage of its own. */
import { TorusGeometry } from 'three';
import { MOODS } from '@/features/town/engine/sky';
import type { World } from '@/features/town/engine/world';
import { C } from '@/features/town/kit/draw';
import type { Point } from '../../../../street/chapter';
import { ground } from '../../../../street/data/parts';
import type { Area, Spot } from '../../../../street/logic/spot';
import { createHill, TRUCK_AT } from '../../place/hill';
import { thing } from '../../place/pieces';
import { doorOf } from '../../place/spots';
import type { FolderId } from './talk';

/** A fence with one hole cuts the yard in two. To the east Kiki cannot see you. */
export const FENCE = { x: -20.6, hole: [5.55, 6.95], high: 1.35 } as const;
export const START = { x: -19.3, z: 0.9, face: Math.PI };
export const BINH = { x: -19.2, z: -0.5, face: 0.5 };
export const CLIMB: Point = { x: -20.15, z: 3, y: 0.4 };
export const TANKS: readonly Spot[] = [
    { x: -23.3, z: 5.8 },
    { x: -26, z: 5.8 },
];
export const TABLE = { x: -28.1, z: 3.5, w: 3, d: 1.3, h: 1.34 };
export const LADDERS: readonly [Spot, Spot] = [
    { x: -26.5, z: 0.6 },
    { x: -24.5, z: 1.5 },
];
export const BIN: Point = { x: -21.6, z: -2.1, y: 0 };
/** Kiki stands on the cab. */
export const ROOF: Point = { x: TRUCK_AT[0] + 1.75, z: TRUCK_AT[1], y: 2.4 };
export const BOWL: Point = { ...ROOF, x: ROOF.x - 0.45 };
export const WALL: Point = { x: -32, z: -1.6, y: 0.8 };
export const DOOR: Point = { x: ROOF.x + 0.05, z: -0.3, y: 0.9 };
export const TOP: Point = { x: -14.3, z: 2.5, y: 1.2 };
export const FOOT: Point = { x: -18.4, z: 2.5, y: 0 };
export const YARD_CLOCK: Point = { x: -23.2, z: -2.75, y: 1.75 };

const box = ({ x, z }: Spot, w: number, d: number): Area => [
    x - w / 2,
    x + w / 2,
    z - d / 2,
    z + d / 2,
];
/** Where Kiki cannot see you. */
export const HIDES = {
    lane: [-28, FENCE.x, 6.35, 8.2] as Area,
    table: box(TABLE, TABLE.w + 0.1, TABLE.d + 0.1),
    nose: [-25.2, -23.5, -3, -0.55] as Area,
};
/** Where a leg ends when you have gone the right way. */
export const ENDS = {
    hole: [-22.2, FENCE.x - 0.25, 5.2, 8.2] as Area,
    tanks: [-28, -26.3, 6.35, 8.2] as Area,
    table: box(TABLE, TABLE.w - 0.1, TABLE.d),
    ladders: HIDES.nose,
};
export const LEAVES: Area = [-26.8, -22.1, 3.9, 5.15];
/** Tins on the ground. */
export const TINS: readonly Spot[] = [
    { x: -25.9, z: 2.55 },
    { x: -23.3, z: 0.4 },
    { x: -23.1, z: 3.1 },
];
/** Behind each of these you wait for what comes next. */
export const REST: Record<
    'hole' | 'tanks' | 'table' | 'ladders' | 'door',
    Spot & { face: number }
> = {
    hole: { x: -19.6, z: 6.2, face: -Math.PI / 2 },
    tanks: { x: -27, z: 7.3, face: Math.PI },
    table: { x: -28.1, z: 3.5, face: 0.4 },
    ladders: { x: -24.5, z: -1.5, face: -Math.PI / 2 },
    door: { x: ROOF.x + 0.05, z: 0.25, face: Math.PI },
};

/** Out of the truck, on the way to the stairs. */
export const MEET = {
    bu: { x: -22.7, z: 0.9, face: 1.4 },
    kiki: { x: -21.35, z: 1.25, y: 0 },
};

/** The inside of the cab is a little stage far away from the hill. */
export const CAB = { x: -64, z: 0 };
const cab = (x: number, z: number, y = 0): Point => ({
    x: CAB.x + x,
    z: CAB.z + z,
    y,
});
export const IN_CAB = { ...cab(-1.1, 0.45), face: Math.PI };
export const CAB_DOOR = cab(-1.75, 0.55, 0.9);
export const PEEK = { ...cab(0.95, -1.25, 0.93), face: -0.3 };
export const FOLDERS: Record<FolderId, Point> = {
    map: cab(-1.05, -0.45, 0.68),
    duck: cab(-0.35, -0.2, 0.12),
    list: cab(0.55, -0.2, 0.12),
    news: cab(1.35, -0.45, 0.72),
};
export const BOTTLE = cab(-0.72, -0.2, 0.02);
export const LUNCH = cab(0.95, -0.2, 0.02);
/** In front of number 1. */
export const HOOK = { ...doorOf(1), face: Math.PI };

const fence = (z0: number, z1: number) =>
    thing(
        [FENCE.x, (z0 + z1) / 2],
        0,
        ({ inked, random }: World) => {
            const d = z1 - z0;
            const n = Math.round(d / 0.3);
            for (let i = 0; i < n; i++)
                inked.box(
                    0.06,
                    FENCE.high + random(-0.06, 0.06),
                    d / n - 0.03,
                    i % 3 ? '#c98d55' : '#b97d4a',
                    0,
                    0,
                    -d / 2 + ((i + 0.5) * d) / n,
                );
            for (const y of [0.35, 1])
                inked.box(0.05, 0.08, d, C.wood, 0.06, y, 0);
        },
        [[-0.06, 0.09, (z0 - z1) / 2, (z1 - z0) / 2, FENCE.high]],
    );
const tank = ({ x, z }: Spot) =>
    thing(
        [x, z],
        0,
        ({ inked }) => {
            inked.cyl(0.72, 0.72, 1.45, '#8fb8d8', 0, 0.16, 0, { sides: 26 });
            for (const y of [0.4, 0.85, 1.3])
                inked.cyl(0.745, 0.745, 0.05, '#6c97bd', 0, y, 0, {
                    sides: 26,
                });
            inked.cyl(0.25, 0.74, 0.16, '#a9cbe4', 0, 1.61, 0, { sides: 26 });
            inked.cyl(0.8, 0.8, 0.16, '#b9a9bd', 0, 0, 0, { sides: 26 });
        },
        [],
        [[0, 0, 0.72]],
    );

export const map = createHill({
    mood: {
        ...MOODS.noon,
        sky: '#bfe0ea',
        sun: '#ffe9b0',
        sunAt: [-11, 13, 9],
    },
    start: START,
    time: [16, 0],
    extra: [
        fence(-3, FENCE.hole[0]),
        fence(FENCE.hole[1], 8),
        // What is left of the planks over the hole
        thing(
            [FENCE.x, (FENCE.hole[0] + FENCE.hole[1]) / 2],
            0,
            ({ inked }) => {
                const d = FENCE.hole[1] - FENCE.hole[0];
                inked.box(0.06, 0.3, d, '#b97d4a', 0, 1.18, 0);
                inked.box(0.06, 0.2, 0.28, '#c98d55', 0, 1, -0.35);
                inked.box(0.06, 0.14, 0.28, '#c98d55', 0, 1.06, 0.3);
            },
        ),
        // A box to climb on, and tins over it
        thing(
            [CLIMB.x, CLIMB.z],
            0,
            ({ inked }) => inked.box(0.55, 0.42, 0.7, '#d9a066', 0, 0, 0),
            [[-0.27, 0.27, -0.35, 0.35, 0.42]],
        ),
        ...TANKS.map(tank),
        thing(
            [-24.65, 5.8],
            0,
            ({ inked }) => {
                inked.box(0.95, 0.75, 0.9, '#c98d55', 0, 0, 0);
                inked.box(0.7, 0.5, 0.65, '#d9a066', 0.05, 0.75, 0, {
                    rot: [0, 0.2, 0],
                });
            },
            [[-0.52, 0.52, -0.45, 0.45, 1.25]],
        ),
        thing(
            [TABLE.x, TABLE.z],
            0,
            ({ inked }) => {
                const { w, d, h } = TABLE;
                inked.box(w, 0.09, d, C.wood, 0, h - 0.09, 0);
                inked.box(w * 0.94, 0.014, 0.34, C.cream, 0, h, 0);
                for (const x of [-1, 1])
                    for (const z of [-1, 1])
                        inked.box(
                            0.09,
                            h - 0.09,
                            0.09,
                            '#8f5b36',
                            x * (w / 2 - 0.1),
                            0,
                            z * (d / 2 - 0.1),
                        );
                inked.cyl(0.14, 0.11, 0.1, C.blue, -0.7, h + 0.01, 0.1);
                inked.cyl(0.07, 0.07, 0.2, C.teal, 0.5, h + 0.01, -0.1);
            },
            [
                [
                    -TABLE.w / 2,
                    TABLE.w / 2,
                    -TABLE.d / 2,
                    TABLE.d / 2,
                    TABLE.h,
                    TABLE.h - 0.09,
                ],
            ],
        ),
        thing(
            [BIN.x, BIN.z],
            0,
            ({ inked }) => {
                inked.cyl(0.33, 0.27, 0.8, '#7d8fa3', 0, 0, 0, { sides: 18 });
                inked.cyl(0.29, 0.29, 0.01, C.ink, 0, 0.8, 0, { sides: 18 });
                inked.add(new TorusGeometry(0.33, 0.03, 8, 24), '#96a8bb', {
                    pos: [0, 0.8, 0],
                    rot: [Math.PI / 2, 0, 0],
                });
            },
            [],
            [[0, 0, 0.33]],
        ),
        thing([YARD_CLOCK.x, YARD_CLOCK.z], 0, ({ inked }) => {
            inked.cyl(0.05, 0.07, 1.5, '#5a4a68', 0, 0, 0);
            inked.cyl(0.36, 0.36, 0.1, C.cream, 0, YARD_CLOCK.y, 0, {
                rot: [Math.PI / 2, 0, 0],
                sides: 30,
            });
        }),
        // Dry leaves in front of the tanks
        thing(
            [(LEAVES[0] + LEAVES[1]) / 2, (LEAVES[2] + LEAVES[3]) / 2],
            0,
            ({ ticks, random }) => {
                for (let i = 0; i < 150; i++)
                    ticks.box(
                        random(0.08, 0.17),
                        0.012,
                        random(0.06, 0.1),
                        ['#c8743c', '#b5562f', '#d99a3f', '#8f5b36'][i % 4],
                        random(-0.5, 0.5) * (LEAVES[1] - LEAVES[0]),
                        random(0.01, 0.05),
                        random(-0.5, 0.5) * (LEAVES[3] - LEAVES[2]),
                        { rot: [random(-0.3, 0.3), random(0, 3), 0] },
                    );
            },
        ),
        // The stage: seat, back, and a window over it
        ground(CAB.x - 2.2, CAB.x + 2.2, -2.2, 2.6, { color: '#6f5d7d' }),
        thing(
            [CAB.x, CAB.z],
            0,
            ({ inked }) => {
                inked.box(4.4, 1, 0.1, '#e0793a', 0, 0, -1);
                inked.box(4.4, 0.35, 0.1, '#e0793a', 0, 1.95, -1);
                for (const x of [-2.1, 2.1]) {
                    inked.box(0.12, 2.3, 3, '#f08a3c', x, 0, 0.5);
                    inked.box(0.3, 1, 0.1, '#e0793a', x * 0.93, 1, -1);
                }
                inked.box(3.1, 0.14, 0.72, C.pink, -0.35, 0.5, -0.5);
                inked.box(3.1, 0.62, 0.14, C.pink, -0.35, 0.64, -0.82);
                for (const x of [-1.75, -0.05, 1.1])
                    inked.box(0.08, 0.5, 0.6, '#5a4a68', x, 0, -0.5);
                inked.box(0.7, 0.66, 0.5, '#5a4a68', 1.62, 0, -0.65);
            },
            [
                [-2.2, 2.2, -1.1, -0.12, 2.3],
                [-2.2, -2, -1, 2, 2.3],
                [2, 2.2, -1, 2, 2.3],
                [-2.2, 2.2, 0.85, 1, 2.3],
            ],
        ),
    ],
});
