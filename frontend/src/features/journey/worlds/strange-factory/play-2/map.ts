/** The big workshop after ten: one line of machines, crates to hide behind, and three places Bolt looks after. */
import { C } from '@/features/town/kit/draw';
import { boxes, drawn, own } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import type { Box } from '@/features/town/engine/walk';
import {
    beltFrame,
    BRICKS,
    clock,
    crates,
    DIM,
    hanging,
    hazard,
    IRON,
    kerb,
    night,
    pipes,
    placeOf,
    plates,
    pool,
    TEAL,
    TIN,
    wallAcross,
    wallAlong,
} from '../place/parts';
import type { HalfId } from './state';

const SHOP: Area = [0, 39, -8, 6];
export const BEGIN = { x: 36, z: 3.6, face: -2 };
/** Where Bolt puts you down. */
export const OUTSIDE = { x: 37.4, z: 4.6, face: -2 };
export const LINE_Z = -4;
export const PITCH = 3.5;
export const slotOf = (i: number) => 8 + i * PITCH;
export const BELT = { x0: 5.4, x1: 30, z: LINE_Z };
/** You push from here. */
export const PUSH_Z = -2.75;
export const LEVER = { x: 31.6, z: -3.2 };
export const HALVES: Record<HalfId, { x: number; z: number }> = {
    east: { x: 35.4, z: -6.4 },
    west: { x: 2, z: -5.4 },
};
export const PRINTER = { x: 34.2, z: -7.7, y: 1.5 };

/** As high as Bu and a little more: no light comes through. */
export const COVER: readonly Box[] = [
    [5, 6.6, -1.3, -0.4, 1.3],
    [11.6, 13.4, -1.3, -0.4, 1.3],
    [18, 20, -1.3, -0.4, 1.3],
    [24.6, 26.4, -1.3, -0.4, 1.3],
    [31.4, 33, -0.6, 0.3, 1.3],
];
export type PostId = 'paint' | 'stairs' | 'lights';
/** Where he stands, and where he looks: at his work, and over the hall. */
export const POSTS: Record<
    PostId,
    { x: number; z: number; work: number; hall: number }
> = {
    paint: { x: 3.6, z: 2.4, work: -Math.PI / 2, hall: 2.35 },
    stairs: { x: 18.6, z: 3.9, work: 0, hall: Math.PI },
    lights: { x: 33.6, z: 2.6, work: Math.PI / 2, hall: -2.35 },
};
/** His way along the hall, between two posts. */
export const AISLE_Z = 2.6;

const always = [
    night,
    ...plates(SHOP, '#8a7aa6', '#6f6090'),
    hazard([5, 31, -2.35, -2.12]),
    wallAlong(0, 39, -8, { windows: [4, 10, 16, 22, 28] }),
    wallAcross(0, -8, 6),
    wallAcross(39, -8, 6),
    pipes(1, 38, -7.7, 2.5),
    clock(37, 2.1, -7.85, [10, 15]),
    kerb(0, 39, 6.1),
    beltFrame(BELT.x0, BELT.x1, BELT.z),
    // Rails that the machines run on
    drawn(({ inked }) => {
        for (const z of [-4.72, -3.28])
            inked.box(BELT.x1 - BELT.x0 + 0.6, 0.05, 0.1, TIN, 17.7, 0, z);
    }),
    ...COVER.map(([x0, x1, z0, z1, h]) => crates([x0, x1, z0, z1], h)),
    // West: the paint room
    own([0.7, 2.6], {
        draw({ inked, glow }) {
            inked.box(1, 2.2, 2.6, BRICKS, 0, 0, 0);
            inked.box(0.06, 1.7, 1, '#e77fa4', 0.5, 0, 0);
            glow.box(0.05, 0.3, 0.7, '#ff8a9a', 0.52, 1.78, 0);
            for (const [z, color] of [
                [-1, C.sun],
                [1, TEAL],
            ] as const)
                inked.cyl(0.24, 0.24, 0.5, color, 0.85, 0, z);
        },
        boxes: [[-0.5, 1.1, -1.3, 1.3, 2.2]],
    }),
    // South: iron stairs that go up into the dark
    own([18.6, 5.4], {
        draw({ inked }) {
            for (let i = 0; i < 6; i++)
                inked.box(1.6, 0.08, 0.3, TIN, -i * 0.34, 0.2 + i * 0.2, 0);
            for (const z of [-0.22, 0.22])
                inked.box(2.3, 0.08, 0.06, IRON, -0.85, 0.6, z, {
                    rot: [0, 0, -0.53],
                });
        },
        boxes: [[-2.4, 0.8, -0.3, 0.3, 1.2]],
    }),
    // East: the door and its lights
    own([38.8, 2.6], {
        draw({ inked, glow }) {
            inked.box(0.3, 2.3, 1.5, TEAL, 0, 0, 0);
            for (const z of [-1.1, 1.1]) {
                inked.box(0.3, 0.3, 0.3, IRON, -0.05, 1.8, z);
                glow.box(0.1, 0.22, 0.22, '#ffe48a', -0.22, 1.84, z);
            }
        },
    }),
    // The lever
    own([LEVER.x, LEVER.z - 0.5], {
        draw({ inked }) {
            inked.box(0.7, 0.5, 0.5, IRON, 0, 0, 0);
            inked.box(0.8, 0.08, 0.6, C.sun, 0, 0.5, 0);
        },
        boxes: [[-0.4, 0.4, -0.3, 0.3, 0.6]],
    }),
    // What prints by itself
    drawn(({ inked }) => {
        inked.box(1.1, 0.8, 0.4, TEAL, PRINTER.x, PRINTER.y, PRINTER.z);
        inked.box(
            0.9,
            0.12,
            0.44,
            IRON,
            PRINTER.x,
            PRINTER.y - 0.04,
            PRINTER.z + 0.03,
        );
        inked.cyl(
            0.18,
            0.18,
            0.8,
            C.paper,
            PRINTER.x,
            PRINTER.y + 0.5,
            PRINTER.z,
            {
                rot: [0, 0, Math.PI / 2],
            },
        );
    }),
    crates([36.2, 37.9, -7.4, -6.1], 1.3),
    boxes(7.6, -7.2, 5, 5),
    boxes(20, -7.2, 4, 7),
    ...[8, 19, 30].flatMap((x) => [hanging(x, -6.4, 3), pool(x, 1.4, 1.6)]),
];
export const map = placeOf([{ key: 'always', list: always }], BEGIN, {
    middle: -1,
    mood: DIM,
    intro: {
        from: { x: 30, y: 7, z: 6 },
        at: { x: 15, y: 0.8, z: -4 },
        face: -2,
    },
});
