/** The round hall where everything is printed. Three belts come out of the machine. */
import { CircleGeometry, TorusGeometry } from 'three';
import { C } from '@/features/town/kit/draw';
import { drawn, own, solid } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import {
    BRICKS,
    clock,
    GOLD,
    hanging,
    INSIDE,
    IRON,
    MORNING,
    night,
    placeOf,
    plates,
    pool,
    TEAL,
    WALL,
} from '../place/parts';
import type { Lane, SheetId } from './data';

const R = 15;
/** Where you can walk. */
const FLOOR: Area = [-13, 13, -12, 10.5];
export const MACHINE = { x: 0, z: -8, scale: 1.45 };
export const LANES: Record<Lane, number> = { 0: -4.3, 1: 0, 2: 4.3 };
export const BELT = { z0: -6.2, z1: 9.8, w: 2.3 };
export const YOU_Z = 5;
export const BEGIN = { x: 0, z: YOU_Z, face: Math.PI };
export const MOUTH = { x: 0, z: -4.4 };
/** The middle of the way that each label flies. */
export const FLIGHTS: Record<SheetId, { x: number; z: number }> = {
    late: { x: -7.2, z: 1.2 },
    right: { x: 7, z: 2.4 },
    truck: { x: 0.2, z: -0.9 },
};
export const CROWD = {
    cuc: { x: -3.2, z: 0.6, face: 2.6 },
    thoa: { x: 5.2, z: 1.2, face: -2.4 },
    vinh: { x: 6.6, z: 0, face: -2 },
    bolt: { x: -5, z: 0, face: 2.2 },
} as const;
/** Half past five, and six when the sun comes up. */
export const CLOCK = { x: -8.2, y: 4.5, z: -11.6, r: 0.95 };
/** Its drawer, on the right of the mouth. */
export const DRAWER = { x: 3, z: -6.3 };

/** A round wall out of flat pieces, with tall windows. The south is open to the camera. */
const wall = drawn(({ inked, glow }) => {
    const n = 22;
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        // North is at PI
        if (Math.cos(a) > 0.42) continue;
        const [x, z] = [Math.sin(a) * R, Math.cos(a) * R];
        inked.at(x, 0, z, a + Math.PI, () => {
            const w = (2 * Math.PI * R) / n + 0.06;
            inked.box(w, 5.6, 0.3, WALL, 0, 0, 0);
            inked.box(w, 0.7, 0.4, BRICKS, 0, 0, 0);
            inked.box(w, 0.2, 0.5, IRON, 0, 5.6, 0);
            // A walk half way up, with a rail
            inked.box(w, 0.14, 0.9, '#8a5a6a', 0, 2.9, 0.5);
            inked.box(w, 0.07, 0.07, TEAL, 0, 3.6, 0.9);
            for (let k = -1; k < 2; k++)
                inked.box(0.06, 0.7, 0.06, TEAL, k * 1.3, 2.95, 0.9);
            if (i % 2) {
                inked.box(1.7, 1.9, 0.1, IRON, 0, 3.5, 0.14);
                glow.box(1.46, 1.66, 0.08, '#8f86d8', 0, 3.62, 0.18);
                inked.box(0.07, 1.66, 0.06, IRON, 0, 3.62, 0.24);
                inked.box(1.46, 0.07, 0.06, IRON, 0, 4.4, 0.24);
            } else {
                inked.box(0.06, 0.06, 0.4, IRON, 0, 2.4, 0.3);
                glow.cyl(0.14, 0.14, 0.34, '#ffd98a', 0, 1.96, 0.46);
                inked.cyl(0.18, 0.1, 0.08, GOLD, 0, 2.3, 0.46);
            }
        });
    }
});
const desk = (x: number, z: number, turn: number) => ({
    ...own([x, z], {
        draw({ inked, glow }) {
            inked.box(2, 0.1, 1, C.wood, 0, 0.78, 0);
            inked.box(0.6, 0.76, 0.9, TEAL, -0.6, 0, 0);
            inked.box(0.1, 0.78, 0.1, C.wood, 0.9, 0, 0.35);
            inked.box(0.1, 0.78, 0.1, C.wood, 0.9, 0, -0.35);
            for (let i = 0; i < 7; i++)
                inked.box(
                    0.6,
                    0.05,
                    0.44,
                    i % 2 ? C.paper : '#e6dcec',
                    0.2,
                    0.88 + i * 0.05,
                    0,
                    { rot: [0, (i % 3) * 0.1, 0] },
                );
            glow.cyl(0.13, 0.13, 0.26, '#ffd98a', -0.6, 0.92, 0);
            inked.cyl(0.05, 0.16, 0.1, GOLD, -0.6, 1.18, 0);
        },
        boxes: [[-1, 1, -0.5, 0.5, 1]],
    }),
    turn,
});

const always = [
    night,
    ...plates(FLOOR, '#8f7fb2', '#73649c'),
    drawn(({ ticks }) => {
        // Rings on the floor, as in the hall of the picture
        for (const [r, color] of [
            [13.6, '#a593c4'],
            [9.4, '#9684ba'],
        ] as const)
            ticks.add(new CircleGeometry(r, 48, 0, Math.PI * 2), color, {
                pos: [0, 0.006 + (13.6 - r) * 0.0005, 0],
                rot: [-Math.PI / 2, 0, 0],
            });
        ticks.add(new TorusGeometry(13.5, 0.07, 4, 60), GOLD, {
            pos: [0, 0.012, 0],
            rot: [-Math.PI / 2, 0, 0],
            scale: [1, 1, 0.05],
        });
    }),
    wall,
    // Flat in the floor: you can walk over them
    drawn(({ inked }) => {
        for (const x of Object.values(LANES))
            for (const side of [-1, 1])
                inked.box(
                    0.12,
                    0.06,
                    BELT.z1 - BELT.z0,
                    TEAL,
                    x + side * (BELT.w / 2 + 0.08),
                    0,
                    (BELT.z0 + BELT.z1) / 2,
                );
    }),
    solid(-4.9, 4.9, -12, -5.4, 4),
    solid(-13, -11.6, -12, 10.5, 1),
    solid(11.6, 13, -12, 10.5, 1),
    solid(-13, 13, 9.4, 10.5, 0.5),
    solid(-13, -4.9, -12, -4.6, 1),
    solid(4.9, 13, -12, -4.6, 1),
    desk(-9.6, -2.6, 0.2),
    desk(9.6, -2.6, -0.2),
    clock(CLOCK.x, CLOCK.y, CLOCK.z, undefined, CLOCK.r),
    ...[-7.5, 7.5].flatMap((x) => [hanging(x, -6.4, 4.2)]),
    pool(0, 4.6, 3),
];

export const DAWN = MORNING;
export const map = placeOf([{ key: 'always', list: always }], BEGIN, {
    middle: 0,
    mood: INSIDE,
    intro: {
        from: { x: 0, y: 2.4, z: 4 },
        at: { x: 0, y: 3, z: -7 },
        face: Math.PI,
    },
});
