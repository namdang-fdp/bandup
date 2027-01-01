/** Behind the theatre: old scenery in the rain, four places to hide, and the back door. */
import {
    CircleGeometry,
    ConeGeometry,
    CylinderGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import type { Box, Circle } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { C } from '@/features/town/kit/draw';
import type { Area, Spot } from '../../logic/spot';
import {
    bin,
    drawn,
    ground,
    lantern,
    own,
    paving,
    solid,
    wallX,
    wallZ,
} from '../../data/parts';

/** Far past the end of the street, so nobody sees one from the other. */
export const YARD: Area = [120, 152.5, -4, 3];
const [WEST, EAST, NORTH, SOUTH] = YARD;
/** Where you come in. */
export const ENTRY = { x: 121.2, z: 0.4, face: Math.PI / 2 };
/** Where the caller stands for each part of the call, with the back to where you come from. */
export const STOPS: readonly (Spot & { face: number })[] = [
    { x: 126.4, z: -1.9, face: 1.25 },
    { x: 133.2, z: -1.9, face: 1.75 },
    { x: 140, z: -1.9, face: 1.3 },
    { x: 146.6, z: -1.9, face: 1.7 },
];
/** What you hide behind, to the west of each of them. */
export const HIDES: readonly Box[] = STOPS.map(({ x }) => [
    x - 2.7,
    x - 1.85,
    -2.85,
    -0.95,
    1.35,
]);
/** The middle of the place behind it. */
export const behind = (part: number): Spot => ({
    x: HIDES[part][0] - 0.38,
    z: STOPS[part].z,
});
/** The way of the caller to a place: around what stands before it, never through. */
export function wayTo(part: number, from: Spot): Spot {
    const [, x1, , z1] = HIDES[part];
    return from.x < x1 + 0.3 ? { x: x1 + 0.45, z: z1 + 0.5 } : STOPS[part];
}
export const DOOR = { x: 150.3, z: NORTH };

/** They leave a dry way, and it is not the shortest. */
export const yardPuddles: readonly Circle[] = STOPS.flatMap(
    ({ x }): Circle[] => [
        [x + 1.5, -1.35, 0.85],
        [x + 2.4, 1.35, 0.8],
    ],
);
export const yardLamps = [
    { x: 129.2, z: NORTH + 0.45 },
    { x: 142.6, z: NORTH + 0.45 },
] as const;
export const yardShines = [
    { x: DOOR.x, z: NORTH + 0.2, w: 1, color: '#ffcf7a' },
    { x: 136.4, z: NORTH, w: 0.8, color: '#ffcf7a' },
] as const;

const BRICK = '#8e5c66';
const TILE = '#d9693f';
/** The back of the fox: bricks, pipes, its ears over the roof and the tail as a chimney. */
const back = drawn(
    ({ inked, glow, ticks, random }) => {
        const w = EAST - WEST + 2;
        inked.box(w, 7.2, 1, BRICK, 0, 0, -0.6);
        inked.box(w + 0.4, 0.3, 1.5, TILE, 0, 7.2, -0.5);
        for (const side of [-1, 1])
            inked.add(new ConeGeometry(1.9, 4.2, 4), TILE, {
                pos: [side * 3.4, 9.4, -0.8],
                rot: [0, Math.PI / 4, side * -0.16],
            });
        for (let i = 0; i < 90; i++)
            ticks.box(
                random(0.2, 0.42),
                0.025,
                0.01,
                C.ink,
                random(-0.49, 0.48) * w,
                random(0.3, 5),
                -0.095,
            );
        for (const x of [-12.5, -6.2, 0.2, 6.6]) {
            inked.box(1.1, 1.25, 0.12, C.wood, x, 2.3, -0.1);
            glow.box(0.9, 1.05, 0.06, '#ffd98a', x, 2.4, -0.02);
            inked.box(0.07, 1.05, 0.1, C.wood, x, 2.4, 0);
            inked.box(0.9, 0.07, 0.1, C.wood, x, 2.9, 0);
        }
        for (const x of [-9.4, 3.4, 11.4]) {
            inked.cyl(0.09, 0.09, 5.6, '#5d7f88', x, 0.1, 0.06, { sides: 8 });
            for (const y of [0.9, 2.8, 4.6])
                inked.cyl(0.12, 0.12, 0.1, '#4b6a72', x, y, 0.06, { sides: 8 });
        }
    },
    [(WEST + EAST) / 2, NORTH],
    5,
);

/** Two minutes to nine, over the back door. */
const clock = drawn(
    ({ inked, glow }) => {
        const flat = { rot: [Math.PI / 2, 0, 0], sides: 28 } as const;
        inked.cyl(0.78, 0.78, 0.14, C.wood, 0, 3.6, 0, { ...flat });
        glow.cyl(0.66, 0.66, 0.06, '#fff1cf', 0, 3.64, 0.08, { ...flat });
        const hand = (minutes: number, long: number, wide: number) => {
            const a = (-minutes / 60) * Math.PI * 2;
            inked.box(
                wide,
                long,
                0.03,
                C.ink,
                -Math.sin(a) * long * 0.5,
                3.67 + Math.cos(a) * long * 0.5 - long / 2,
                0.14,
                { rot: [0, 0, a] },
            );
        };
        hand(((8 + 58 / 60) / 12) * 60, 0.34, 0.09);
        hand(58, 0.54, 0.055);
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            inked.box(
                0.05,
                i % 3 ? 0.07 : 0.13,
                0.02,
                C.ink,
                Math.sin(a) * 0.55,
                3.67 + Math.cos(a) * 0.55 - 0.05,
                0.12,
                { rot: [0, 0, -a] },
            );
        }
    },
    [DOOR.x, NORTH],
);

const frame = drawn(
    ({ inked, glow }) => {
        // What you see when the door stands open
        glow.box(1.1, 2.05, 0.05, '#ffcf7a', 0, 0.05, -0.06);
        for (const side of [-1, 1])
            inked.box(0.16, 2.25, 0.22, C.wood, side * 0.64, 0, 0.02);
        inked.box(1.5, 0.18, 0.26, C.wood, 0, 2.2, 0.02);
        inked.box(1.7, 0.12, 0.6, C.steel, 0, 0, 0.2);
        inked.box(1.9, 0.08, 0.9, C.red, 0, 2.62, 0.4, { rot: [0.25, 0, 0] });
    },
    [DOOR.x, NORTH],
);

const hide = (part: number, draw: Parameters<typeof own>[1]['draw']) => {
    const [x0, x1, z0, z1, h] = HIDES[part];
    const [w, d] = [(x1 - x0) / 2, (z1 - z0) / 2];
    return own([(x0 + x1) / 2, (z0 + z1) / 2], {
        draw,
        boxes: [[-w, w, -d, d, h]],
    });
};
const hides = [
    // Crates of the last play
    hide(0, ({ inked, ticks }) => {
        for (const [z, y, size, color] of [
            [-0.5, 0, 0.82, '#c98d55'],
            [0.44, 0, 0.9, C.wood],
            [-0.05, 0.86, 0.62, '#d9a066'],
        ] as const) {
            inked.box(size, size, size, color, 0, y, z, {
                rot: [0, z * 0.14, 0],
            });
            for (const dy of [0.1, size - 0.12])
                inked.box(
                    size + 0.04,
                    0.07,
                    size + 0.04,
                    '#8a5a3c',
                    0,
                    y + dy,
                    z,
                    {
                        rot: [0, z * 0.14, 0],
                    },
                );
            ticks.box(
                0.3,
                0.03,
                0.01,
                C.ink,
                0,
                y + size / 2,
                z + size / 2 + 0.02,
            );
        }
    }),
    // Costumes on a rail, and somebody's big shoes
    hide(1, ({ inked }) => {
        for (const z of [-0.9, 0.9]) {
            inked.cyl(0.035, 0.035, 1.6, C.steel, 0, 0.05, z, { sides: 8 });
            inked.box(0.6, 0.06, 0.08, C.steel, 0, 0, z);
        }
        inked.box(0.05, 0.05, 1.86, C.steel, 0, 1.6, 0);
        [C.red, C.teal, C.sun, '#7d5a86', C.pink, C.blue].forEach(
            (color, i) => {
                const z = i * 0.3 - 0.76;
                inked.box(0.58, 1.05 + (i % 2) * 0.14, 0.2, color, 0, 0.36, z);
                inked.add(new SphereGeometry(0.29, 10, 7), color, {
                    pos: [0, 1.44 + (i % 2) * 0.06, z],
                    scale: [1, 0.45, 0.36],
                });
            },
        );
        for (const z of [-0.4, -0.15])
            inked.box(0.34, 0.14, 0.16, C.ink, 0.24, 0, z);
    }),
    // The moon, painted on wood
    hide(2, ({ inked, ticks }) => {
        inked.add(new CylinderGeometry(0.98, 0.98, 0.14, 30), C.sun, {
            pos: [0, 0.98, 0],
            rot: [0, 0, Math.PI / 2],
        });
        for (const side of [-1, 1]) {
            for (const [y, z, r] of [
                [1.3, 0.3, 0.17],
                [0.72, -0.4, 0.23],
                [0.5, 0.36, 0.12],
            ])
                ticks.add(new CircleGeometry(r, 18), '#d99a1f', {
                    pos: [side * 0.08, y, z],
                    rot: [0, (side * Math.PI) / 2, 0],
                });
            inked.box(0.5, 0.09, 0.1, C.wood, side * 0.2, 0, side * 0.5);
        }
        inked.box(0.07, 1.1, 0.1, C.wood, -0.24, 0, 0, { rot: [0, 0, -0.35] });
        inked.box(0.07, 1.1, 0.1, C.wood, 0.24, 0, 0.3, { rot: [0, 0, 0.35] });
    }),
    // A wooden horse, and the sea it came over
    hide(3, ({ inked }) => {
        for (let i = 0; i < 4; i++)
            inked.add(new TorusGeometry(0.27, 0.09, 7, 14, Math.PI), C.blue, {
                pos: [0.28, 0.06, i * 0.5 - 0.75],
                rot: [0, Math.PI / 2, 0],
            });
        inked.box(0.16, 0.2, 1.9, C.teal, 0.28, 0, 0);
        inked.add(new SphereGeometry(0.42, 16, 10), C.cream, {
            pos: [-0.12, 0.86, -0.1],
            scale: [0.72, 0.8, 1.5],
        });
        for (const [x, z] of [
            [-0.3, -0.5],
            [0.06, -0.5],
            [-0.3, 0.3],
            [0.06, 0.3],
        ])
            inked.cyl(0.07, 0.06, 0.7, C.cream, x, 0, z, { sides: 8 });
        inked.box(0.26, 0.72, 0.3, C.cream, -0.12, 0.96, 0.55, {
            rot: [0.45, 0, 0],
        });
        inked.box(0.27, 0.27, 0.58, C.cream, -0.12, 1.45, 0.86, {
            rot: [0.3, 0, 0],
        });
        inked.box(0.1, 0.72, 0.16, C.red, -0.12, 1.1, 0.34, {
            rot: [0.45, 0, 0],
        });
        inked.box(0.62, 0.12, 0.6, C.pink, -0.12, 1.14, -0.15);
    }),
];

/** A tree, a cloud and a ladder that nobody needs tonight, along the wall. */
const scenery = drawn(
    ({ inked }) => {
        const tree = (x: number, z: number) => {
            inked.box(0.3, 1.2, 0.08, C.wood, x, 0, z);
            for (const [dx, y, r, color] of [
                [0, 1.9, 0.72, C.leaf],
                [-0.5, 1.5, 0.45, C.leafDark],
                [0.5, 1.55, 0.48, C.leafDark],
            ] as const)
                inked.add(new CylinderGeometry(r, r, 0.08, 18), color, {
                    pos: [x + dx, y, z + (color === C.leaf ? 0.05 : 0)],
                    rot: [Math.PI / 2, 0, 0],
                });
        };
        tree(122.4, -3.6);
        tree(137, -3.6);
        for (const [dx, r] of [
            [-0.5, 0.36],
            [0, 0.52],
            [0.55, 0.4],
        ])
            inked.add(new CylinderGeometry(r, r, 0.08, 18), C.paper, {
                pos: [144.4 + dx, 0.5, -3.55],
                rot: [Math.PI / 2 - 0.12, 0, 0],
            });
        for (const side of [-1, 1])
            inked.box(0.07, 3, 0.07, C.wood, 131 + side * 0.24, 0, -3.65, {
                rot: [-0.1, 0, 0],
            });
        for (let i = 0; i < 7; i++)
            inked.box(0.44, 0.06, 0.06, C.wood, 131, 0.35 + i * 0.4, -3.65);
    },
    [0, 0],
);

export const yard: readonly Placed[] = [
    ground(WEST, EAST, NORTH, SOUTH + 0.1),
    paving(WEST, EAST, NORTH, SOUTH),
    ground(WEST - 14, EAST + 14, NORTH - 8, SOUTH + 12, {
        h: -0.03,
        walkable: false,
        color: '#5f5578',
    }),
    back,
    solid(WEST, EAST, NORTH - 0.5, NORTH, 3),
    frame,
    clock,
    ...hides,
    scenery,
    // Deep enough for the scenery along the wall
    ...[
        [121.6, 123.2],
        [130.6, 131.4],
        [136.1, 137.9],
        [143.6, 145.3],
    ].map(([x0, x1]) => solid(x0, x1, NORTH, NORTH + 0.5, 1)),
    wallX(WEST, EAST, SOUTH + 0.1, 0.45),
    wallZ(WEST - 0.1, NORTH, SOUTH, 1.4),
    wallZ(EAST + 0.1, NORTH, SOUTH, 1.4),
    bin(128.4, 2.3),
    bin(141.7, 2.4),
    ...yardLamps.map(({ x, z }) => lantern(x, z)),
];
