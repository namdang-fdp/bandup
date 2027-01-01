/** The theatre as it stands there: walls, old scenery, seats and a loft with lamps. */
import {
    CircleGeometry,
    ConeGeometry,
    CylinderGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import type { World } from '@/features/town/engine/world';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import type { Group, StreetMap } from '../../chapter';
import {
    drawn,
    ground,
    lantern,
    own,
    solid,
    wallX,
    wallZ,
} from '../../data/parts';
import type { Area } from '../../logic/spot';
import type { HideId } from './talk';
import {
    BEAM,
    BEGIN,
    CRATES,
    DOOR,
    DOORS,
    HORNS,
    LOFT,
    PORCH,
    ROWS,
    STAGE,
    TOP,
    UP,
    WINGS,
} from './map';

const BRICK = '#8e5c66';
const PLUM = '#6a3d63';
const WINE = '#a32748';
const WINE_DARK = '#7f1d3c';
const GOLD = '#f0b93f';
const BOARDS = '#b9775a';
const DARK = '#3a2450';

/* Floors. No two lie on top of each other. */

const floors: readonly Placed[] = [
    ground(...PORCH),
    ground(-1, 24, -4, 5, { color: '#7a5c78' }),
    ground(...STAGE, { h: UP, color: BOARDS }),
    ground(23.4, 24, -1.5, 1.5, { h: UP / 2, color: BOARDS }),
    ground(31, 33, 3.6, 4.2, { h: UP / 2, color: BOARDS }),
    ...(
        [
            [24, 31, 3.6, 4.2],
            [33, 40.2, 3.6, 4.2],
            [24, 40.2, 4.2, 13],
        ] as const
    ).map((area) =>
        ground(area[0], area[1], area[2], area[3], { color: '#8c4a68' }),
    ),
    ground(40.2, 58, 7.8, 13, { color: '#d9ab86' }),
    ground(42.6, 45.4, 5.2, 7.8, { color: '#8d7a9c' }),
    ground(47.8, 50.2, 3, 7.8, { color: '#d9ab86' }),
    ground(52.6, 55.4, 5.2, 7.8, { color: '#8d7a9c' }),
    ground(41.5, 58, -4.2, 3, { color: '#c98f74' }),
    ground(41.5, 58, -12.5, -4.2, { color: '#8276ad' }),
    // Nine steps up to the lamps
    ...Array.from({ length: 9 }, (_, i) =>
        ground(41.5 - (i + 1) * 0.5, 41.5 - i * 0.5, -12, -10.5, {
            h: ((i + 1) * TOP) / 9,
            color: '#a8705f',
        }),
    ),
    ground(...LOFT, { h: TOP, color: '#9a6a5e' }),
    // The night around the house
    ground(-30, 90, -40, 45, { h: -0.03, walkable: false, color: '#2a2050' }),
];

/** Lines between the boards, along x, and a few nails. */
const planks = ([x0, x1, z0, z1]: Area, y = 0.004, color = '#6d4054') =>
    drawn(
        ({ ticks, random }) => {
            for (let z = z0 + 0.5; z < z1 - 0.1; z += 0.55) {
                ticks.box(x1 - x0, 0.004, 0.016, color, (x0 + x1) / 2, y, z);
                for (let x = x0 + random(0.4, 2.4); x < x1; x += random(2, 3.4))
                    ticks.box(0.016, 0.004, 0.54, color, x, y, z + 0.27);
            }
        },
        [0, 0],
        Math.round(x0 + z0 * 3),
    );
/** Flowers on tiles, as in every old hall here. */
const tiles = ([x0, x1, z0, z1]: Area) =>
    drawn(({ ticks }) => {
        for (let x = x0 + 0.8; x < x1; x += 1.1)
            for (let z = z0 + 0.7; z < z1; z += 1.1) {
                for (const turn of [0, Math.PI / 2])
                    ticks.box(0.34, 0.004, 0.09, '#a33a56', x, 0.004, z, {
                        rot: [0, turn + Math.PI / 4, 0],
                    });
                ticks.box(0.12, 0.004, 0.12, C.teal, x + 0.55, 0.004, z + 0.55);
            }
    });

const swag = (
    { inked }: Pick<World, 'inked'>,
    x0: number,
    x1: number,
    y: number,
    z: number,
    n: number,
    color = WINE,
) => {
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
        const x = x0 + (i + 0.5) * w;
        inked.add(
            new CylinderGeometry(
                w * 0.52,
                w * 0.52,
                0.12,
                16,
                1,
                false,
                0,
                Math.PI,
            ),
            color,
            {
                pos: [x, y, z],
                rot: [Math.PI / 2, Math.PI / 2, 0],
                scale: [0.72, 1, 1],
            },
        );
        inked.box(w * 0.94, 0.05, 0.14, GOLD, x, y - 0.03, z);
        inked.blob(0.07, GOLD, x + w / 2, y - 0.16, z + 0.04, { facets: 1 });
    }
};
/** Cloth that hangs in folds. */
const cloth = (
    { inked }: Pick<World, 'inked'>,
    along: 'x' | 'z',
    from: number,
    to: number,
    at: number,
    h: number,
    y = 0,
    [light, dark] = [WINE, WINE_DARK],
) => {
    const n = Math.max(2, Math.round((to - from) / 0.34));
    for (let i = 0; i < n; i++) {
        const mid = from + ((i + 0.5) * (to - from)) / n;
        const [x, z] = along === 'x' ? [mid, at] : [at, mid];
        inked.cyl(0.15, 0.2, h, i % 2 ? dark : light, x, y, z, { sides: 9 });
    }
};

/* The back door, as you saw it from the yard. */

const back = (x0: number, x1: number) =>
    own([(x0 + x1) / 2, 4.8], {
        draw({ inked, ticks, random }) {
            const w = x1 - x0;
            inked.box(w, 4.6, 0.4, BRICK, 0, 0, 0);
            inked.box(w + 0.05, 0.2, 0.6, '#d9693f', 0, 4.6, 0);
            for (let i = 0; i < w * 3; i++)
                ticks.box(
                    random(0.2, 0.42),
                    0.025,
                    0.01,
                    C.ink,
                    random(-0.47, 0.46) * w,
                    random(0.3, 4.4),
                    0.205,
                );
        },
        boxes: [[(x0 - x1) / 2, (x1 - x0) / 2, -0.2, 0.2, 4.6]],
    });
const doorway = drawn(
    (world) => {
        const { inked, glow, ticks } = world;
        // Over the door, and its frame
        inked.box(DOOR.w, 2.5, 0.4, BRICK, 0, 2.1, -0.2);
        for (const side of [-1, 1])
            inked.box(0.16, 2.25, 0.3, C.wood, side * 0.76, 0, 0.02);
        inked.box(1.7, 0.18, 0.34, C.wood, 0, 2.15, 0.02);
        inked.box(1.9, 0.08, 0.9, C.red, 0, 2.62, 0.4, { rot: [0.25, 0, 0] });
        // Nine o'clock
        const flat = { rot: [Math.PI / 2, 0, 0], sides: 28 } as const;
        inked.cyl(0.66, 0.66, 0.14, C.wood, 0, 3.55, 0.05, { ...flat });
        glow.cyl(0.55, 0.55, 0.06, '#fff1cf', 0, 3.6, 0.13, { ...flat });
        const hand = (a: number, long: number, wide: number) =>
            inked.box(
                wide,
                long,
                0.03,
                C.ink,
                Math.sin(a) * long * 0.5,
                3.63 + Math.cos(a) * long * 0.5 - long / 2,
                0.19,
                { rot: [0, 0, -a] },
            );
        hand(-Math.PI / 2, 0.3, 0.09);
        hand(0, 0.44, 0.055);
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            inked.box(
                0.05,
                0.08,
                0.02,
                C.ink,
                Math.sin(a) * 0.46,
                3.59 + Math.cos(a) * 0.46,
                0.17,
                { rot: [0, 0, -a] },
            );
        }
        // A brass bell with a string
        inked.add(new ConeGeometry(0.13, 0.2, 12), GOLD, {
            pos: [1.12, 1.95, 0.16],
        });
        inked.blob(0.05, GOLD, 1.12, 1.84, 0.16, { facets: 1 });
        ticks.box(0.02, 0.45, 0.02, C.cream, 1.12, 1.38, 0.17);
        // Where everybody else went in tonight: wet shoes
        for (const [x, color] of [
            [-1.5, '#e9a9bd'],
            [-1.9, C.cream],
            [-2.3, C.teal],
        ] as const)
            for (const dz of [0, 0.16])
                inked.box(0.13, 0.08, 0.26, color, x + dz, 0, 0.42);
    },
    [DOOR.x, DOOR.z],
);
const porch = [
    lantern(DOOR.x - 1.35, 5.35),
    lantern(DOOR.x + 3.9, 5.35),
    wallX(-1, 9, 8.7, 0.5),
    wallZ(-1.1, 4.6, 8.7, 1.3),
    wallZ(9.1, 5, 8.7, 1.3),
    own([7.6, 5.5], {
        draw({ inked }) {
            inked.box(1, 0.8, 0.7, C.leafDark, 0, 0, 0);
            inked.box(1.1, 0.12, 0.8, C.leaf, 0, 0.8, 0, { rot: [0.1, 0, 0] });
        },
        boxes: [[-0.5, 0.5, -0.35, 0.35, 0.9]],
    }),
];

/* Behind the stage */

const DRAWN: Record<HideId, (world: World) => void> = {
    boxes: ({ inked }) => {
        for (const [z, y, size, color] of [
            [-0.47, 0, 0.84, '#c98d55'],
            [0.47, 0, 0.88, C.wood],
            [-0.05, 0.88, 0.5, '#d9a066'],
        ] as const) {
            const rot = [0, z * 0.14, 0] as const;
            inked.box(size, size, size, color, 0, y, z, { rot });
            for (const dy of [0.08, size - 0.14])
                inked.box(
                    size + 0.04,
                    0.07,
                    size + 0.04,
                    '#8a5a3c',
                    0,
                    y + dy,
                    z,
                    { rot },
                );
        }
    },
    costumes: ({ inked }) => {
        for (const z of [-1, 1]) {
            inked.cyl(0.035, 0.035, 1.5, C.steel, 0, 0, z, { sides: 8 });
            inked.box(0.6, 0.06, 0.08, C.steel, 0, 0, z);
        }
        inked.box(0.05, 0.05, 2.06, C.steel, 0, 1.5, 0);
        [C.red, C.teal, C.sun, '#9a63a8', C.pink, C.blue, C.cream].forEach(
            (color, i) => {
                const z = i * 0.29 - 0.87;
                inked.box(0.6, 1.02 + (i % 2) * 0.12, 0.2, color, 0, 0.3, z);
                inked.add(new SphereGeometry(0.29, 10, 7), color, {
                    pos: [0, 1.34 + (i % 2) * 0.06, z],
                    scale: [1, 0.45, 0.36],
                });
            },
        );
    },
    moon: ({ inked, ticks }) => {
        inked.add(new CylinderGeometry(1, 1, 0.16, 30), C.sun, {
            pos: [0, 1, 0],
            rot: [0, 0, Math.PI / 2],
        });
        for (const side of [-1, 1]) {
            for (const [y, z, r] of [
                [1.32, 0.3, 0.17],
                [0.74, -0.4, 0.23],
                [0.5, 0.36, 0.12],
            ])
                ticks.add(new CircleGeometry(r, 18), '#d99a1f', {
                    pos: [side * 0.09, y, z],
                    rot: [0, (side * Math.PI) / 2, 0],
                });
            inked.box(0.6, 0.09, 0.12, C.wood, 0, 0, side * 0.5);
        }
    },
    horse: ({ inked }) => {
        inked.box(0.5, 0.14, 2, C.teal, 0, 0, 0);
        inked.add(new SphereGeometry(0.42, 16, 10), C.cream, {
            pos: [0, 0.86, -0.1],
            scale: [0.8, 0.8, 1.6],
        });
        for (const [x, z] of [
            [-0.2, -0.55],
            [0.2, -0.55],
            [-0.2, 0.35],
            [0.2, 0.35],
        ])
            inked.cyl(0.07, 0.06, 0.7, C.cream, x, 0.1, z, { sides: 8 });
        inked.box(0.28, 0.66, 0.32, C.cream, 0, 0.94, 0.58, {
            rot: [0.45, 0, 0],
        });
        inked.box(0.29, 0.27, 0.58, C.cream, 0, 1.36, 0.86, {
            rot: [0.3, 0, 0],
        });
        inked.box(0.1, 0.68, 0.16, C.red, 0, 1.08, 0.36, {
            rot: [0.45, 0, 0],
        });
        inked.box(0.72, 0.12, 0.6, C.pink, 0, 1.14, -0.15);
    },
    tree: ({ inked }) => {
        inked.box(0.16, 1, 0.34, C.wood, 0, 0, 0);
        inked.box(0.6, 0.08, 0.9, C.wood, 0, 0, 0);
        for (const [z, y, r, color] of [
            [0, 1.02, 0.56, C.leaf],
            [-0.56, 0.84, 0.42, C.leafDark],
            [0.56, 0.84, 0.42, C.leafDark],
        ] as const)
            inked.add(new CylinderGeometry(r, r, 0.14, 18), color, {
                pos: [color === C.leaf ? 0.07 : -0.04, y, z],
                rot: [0, 0, Math.PI / 2],
            });
        for (const [z, y] of [
            [-0.2, 1.1],
            [0.24, 0.9],
            [0.6, 0.8],
        ])
            inked.blob(0.08, C.red, 0.18, y, z, { facets: 1 });
    },
};
const hides = ROWS.flat().map(({ id, box: [x0, x1, z0, z1, h] }) => {
    const [w, d] = [(x1 - x0) / 2, (z1 - z0) / 2];
    return own([(x0 + x1) / 2, (z0 + z1) / 2], {
        draw: DRAWN[id],
        boxes: [[-w, w, -d, d, h]],
    });
});
const wings: readonly Placed[] = [
    planks([WINGS[0], 23.4, WINGS[2], 5], 0.004, '#5a4064'),
    wallX(-1, 24, -4.1, 4.2, DARK),
    wallZ(-1.1, -4.2, 4.6, 2.2, DARK),
    ...hides,
    // Ropes, a ladder, and the horns his voice comes out of
    drawn(({ inked, ticks }) => {
        for (const x of [1, 2, 8.6, 9.4, 17, 22.2])
            inked.cyl(0.03, 0.03, 3.9, '#d9b98a', x, 0.2, -3.9, { sides: 6 });
        for (const side of [-1, 1])
            inked.box(0.07, 3.4, 0.07, C.wood, 10.6 + side * 0.24, 0, -3.85);
        for (let i = 0; i < 8; i++)
            inked.box(0.44, 0.06, 0.06, C.wood, 10.6, 0.35 + i * 0.4, -3.85);
        for (const { x, y } of HORNS) {
            inked.add(new ConeGeometry(0.34, 0.5, 14), GOLD, {
                pos: [x, y - 0.3, -3.66],
                rot: [-Math.PI / 2, 0, 0],
            });
            ticks.add(new CircleGeometry(0.22, 16), C.ink, {
                pos: [x, y - 0.3, -3.39],
            });
        }
    }),
    // Legs of cloth on both sides of the way to the stage
    own([24, 0], {
        draw(world) {
            cloth(world, 'z', -4.4, -1.55, -0.1, 4.6);
            cloth(world, 'z', 1.55, 4.4, -0.1, 4.6);
        },
        boxes: [
            [-0.35, 0.1, -4.5, -1.5, 4.6],
            [-0.35, 0.1, 1.5, 4.8, 4.6],
        ],
    }),
];

/* The stage */

/** The town by the water, painted on cloth. */
const painted = own([32, -4.6], {
    draw({ inked, glow, ticks, random }) {
        inked.box(16.4, 6.6, 0.1, '#4b3f8f', 0, UP, -0.1);
        ticks.box(16.2, 1.5, 0.01, '#3566a8', 0, UP + 0.1, -0.04);
        for (let i = 0; i < 24; i++)
            ticks.box(
                random(0.3, 1),
                0.03,
                0.01,
                '#8fb4e8',
                random(-7.6, 7.6),
                UP + random(0.2, 1.4),
                -0.03,
            );
        glow.add(new CircleGeometry(0.7, 30), '#fff1cf', {
            pos: [5.4, UP + 5.2, -0.03],
        });
        [
            [-7, 1.8, 2.3, '#f0b98f'],
            [-5.1, 1.7, 3, '#f2d08a'],
            [-3.1, 1.9, 2.1, '#e9a9bd'],
            [3.4, 1.8, 2.2, '#9dc3a0'],
            [5.3, 1.7, 2.8, '#f0b98f'],
            [7.1, 1.8, 2.1, '#a9cbe0'],
        ].forEach(([x, w, h, color]) => {
            const [at, wide, high] = [x, w, h] as number[];
            const y = UP + 1.3;
            inked.box(wide, high, 0.06, color as string, at, y, 0);
            inked.box(wide + 0.3, 0.24, 0.08, '#c9645a', at, y + high, 0.02);
            for (const dx of [-0.4, 0.4])
                for (let dy = 0.5; dy < high - 0.4; dy += 0.9)
                    glow.box(0.36, 0.5, 0.03, '#ffd98a', at + dx, y + dy, 0.04);
        });
        // The bridge
        inked.add(new TorusGeometry(1.7, 0.16, 6, 26, Math.PI), '#e9dcea', {
            pos: [0, UP + 1, 0],
            scale: [1, 0.55, 0.5],
        });
    },
    boxes: [[-8.1, 8.1, -0.2, 0.15, 6.6]],
});
const stage: readonly Placed[] = [
    planks([24, 40, -4.5, 3.6], UP + 0.004),
    // The beam he sits on, and the ropes that hold it
    drawn(
        ({ inked }) => {
            inked.box(15.6, 0.16, 0.2, C.wood, 0, -0.18, 0);
            for (const x of [-7.4, -2.6, 2.6, 7.4])
                inked.cyl(0.03, 0.03, 3, '#d9b98a', x, -0.02, 0, { sides: 6 });
        },
        [BEAM.x, BEAM.z],
    ),
    // The edge: gold, folds, and little lamps
    drawn(
        (world) => {
            const { inked, glow } = world;
            for (const [x0, x1] of [
                [-8, -1],
                [1, 8],
            ]) {
                inked.box(
                    x1 - x0,
                    0.14,
                    0.24,
                    GOLD,
                    (x0 + x1) / 2,
                    UP - 0.1,
                    0,
                );
                swag(world, x0, x1, UP - 0.1, 0.1, 5);
                for (let x = x0 + 0.7; x < x1; x += 1.4) {
                    inked.cyl(0.16, 0.2, 0.1, C.ink, x, UP + 0.02, -0.02);
                    glow.add(new SphereGeometry(0.1, 10, 7), '#ffe3a0', {
                        pos: [x, UP + 0.16, -0.06],
                    });
                }
            }
        },
        [32, 3.7],
    ),
    solid(24, 31, 3.6, 3.78, 0.9),
    solid(33, 40, 3.6, 3.78, 0.9),
    wallZ(40.1, -4.6, 3.6, 2.4, PLUM),
];
/** Two pillars. Over the stage there is only air, or you would not see who sits there. */
const pillars = [24, 40].map((x) =>
    own([x, 3.95], {
        draw({ inked }) {
            inked.box(0.7, 0.5, 0.5, GOLD, 0, 0, 0);
            inked.box(0.5, 5.6, 0.36, C.teal, 0, 0.5, 0);
            inked.box(0.16, 5.2, 0.4, GOLD, 0, 0.7, 0);
            inked.box(0.8, 0.5, 0.56, GOLD, 0, 6.1, 0);
        },
        boxes: [[-0.3, 0.3, -0.2, 0.2, 6]],
    }),
);

/* The seats, and the ways out */

const row = (x0: number, x1: number, z: number) =>
    own([(x0 + x1) / 2, z], {
        draw({ inked }) {
            const n = Math.round((x1 - x0) / 0.85);
            for (let i = 0; i < n; i++) {
                const x = (i + 0.5) * ((x1 - x0) / n) - (x1 - x0) / 2;
                inked.box(0.66, 0.62, 0.14, WINE, x, 0.3, 0.26);
                inked.box(0.66, 0.16, 0.5, '#c43a5c', x, 0.3, 0);
                inked.box(0.1, 0.5, 0.5, GOLD, x + 0.38, 0, 0);
            }
        },
        boxes: [[(x0 - x1) / 2, (x1 - x0) / 2, -0.3, 0.36, 0.9]],
    });
const hall: readonly Placed[] = [
    ...[6.2, 7.6, 9].flatMap((z) => [row(25.4, 30.8, z), row(33.2, 38.6, z)]),
    drawn(({ ticks }) => {
        ticks.box(1.7, 0.004, 9, WINE, 32, 0.004, 8.7);
        ticks.box(25, 0.004, 1.5, WINE, 44.5, 0.005, 10.8);
    }),
    wallZ(23.9, 3.6, 13, 2, PLUM),
    wallX(23.8, 58.2, 13.1, 0.5, PLUM),
    wallZ(58.1, 7.8, 13, 2, PLUM),
    tiles([40.2, 58, 11.6, 13]),
    tiles([47.9, 50.2, 3.2, 7.6]),
    // Small rooms with nothing but dust
    ...[44, 54].flatMap((x) => [
        wallZ(x - 1.5, 5.1, 7.8, 1.5, DARK),
        wallZ(x + 1.5, 5.1, 7.8, 1.5, DARK),
        wallX(x - 1.5, x + 1.5, 5.1, 2.2, DARK),
    ]),
    wallZ(47.7, 3.1, 7.8, 1.5, PLUM),
    wallZ(50.3, 3.1, 7.8, 1.5, PLUM),
];
/** A wall with gaps that each have a name of their own. */
const gapped = (
    x0: number,
    x1: number,
    z: number,
    gaps: readonly [number, number][],
    h: number,
    color: string,
) => {
    const ends = [x0, ...gaps.flat(), x1];
    return Array.from({ length: gaps.length + 1 }, (_, i) =>
        wallX(ends[i * 2], ends[i * 2 + 1], z, h, color),
    );
};
const opening = (x: number, z: number, h: number, wall: string) =>
    drawn(
        ({ inked }) => {
            inked.box(1.5, h - 2.15, 0.2, wall, 0, 2.15, 0);
            inked.box(1.8, 0.16, 0.3, C.wood, 0, 2.05, 0);
            for (const side of [-1, 1])
                inked.box(0.14, 2.1, 0.3, C.wood, side * 0.8, 0, 0);
        },
        [x, z],
    );
const curtained = (x: number, colors: [string, string]) =>
    drawn(
        (world) => {
            for (const side of [-1, 1]) {
                const edge = side * 0.72;
                cloth(
                    world,
                    'x',
                    Math.min(edge, edge - side * 0.42),
                    Math.max(edge, edge - side * 0.42),
                    0.2,
                    1.95,
                    0.05,
                    colors,
                );
            }
            world.inked.box(1.7, 0.3, 0.2, colors[0], 0, 1.9, 0.22);
            world.inked.cyl(0.04, 0.04, 2, GOLD, 0, 1.25, 0.24, {
                rot: [0, 0, Math.PI / 2],
                sides: 8,
            });
        },
        [x, 8],
    );
const doors: readonly Placed[] = [
    ...gapped(
        40.2,
        58.2,
        7.9,
        Object.values(DOORS).map(({ x }) => [x - 0.75, x + 0.75]),
        2.9,
        '#e2b06a',
    ),
    ...Object.values(DOORS).map(({ x }) => opening(x, 7.9, 2.9, '#e2b06a')),
    curtained(DOORS.blueCurtain.x, [C.blue, '#3a62a0']),
    curtained(DOORS.redCurtain.x, [C.red, '#a92f35']),
    // A red door, and no curtain at all
    drawn(
        ({ inked }) => {
            inked.box(0.08, 2, 1.1, C.red, -0.68, 0.03, 0.56);
            inked.blob(0.06, GOLD, -0.6, 1, 0.95, { facets: 1 });
        },
        [DOORS.redDoor.x, 8],
    ),
];
const foyer: readonly Placed[] = [
    tiles([44.5, 58, -3.6, 2.8]),
    wallZ(41.4, -4.2, 3, 2, PLUM),
    wallZ(58.1, -12.6, 3, 2, PLUM),
    // Stairs that end in the air
    own([42.75, -2.3], {
        draw({ inked }) {
            for (let i = 0; i < 6; i++) {
                const gone = i === 2 || i === 4;
                inked.box(
                    0.42,
                    0.12,
                    gone ? 0.5 : 2.6,
                    gone ? '#8a5a3c' : C.wood,
                    1 - i * 0.42,
                    0.24 + i * 0.3 - (gone ? 0.18 : 0),
                    gone ? 0.9 : 0,
                    { rot: [0, 0, gone ? 0.5 : 0] },
                );
            }
            for (const z of [-1.35, 1.35])
                inked.box(2.9, 0.14, 0.14, C.wood, 0, 0.9, z, {
                    rot: [0, 0, -0.62],
                });
            inked.box(0.9, 0.08, 0.2, '#8a5a3c', 1.1, 0, 1, {
                rot: [0, 0.7, 0],
            });
            // Somebody has closed them off
            inked.box(0.06, 0.16, 2.9, C.sun, 1.4, 0.75, 0);
        },
        boxes: [[-1.25, 1.25, -1.7, 1.6, 1]],
    }),
];
const archway: readonly Placed[] = [
    ...gapped(41.4, 58.2, -4.1, [[54.25, 55.75]], 2.9, '#c98aa8'),
    opening(55, -4.1, 2.9, '#c98aa8'),
];
const middle: readonly Placed[] = gapped(
    41.4,
    58.2,
    3.1,
    [[47.8, 50.2]],
    2.6,
    '#c98aa8',
);
/** Three big things that somebody could hide behind. */
const music = {
    piano: own([44, -9.7], {
        draw({ inked, ticks }) {
            inked.box(2.4, 1.15, 0.7, '#2b1c36', 0, 0, -0.1);
            inked.box(2.5, 0.1, 0.8, '#3d2a4c', 0, 1.15, -0.1);
            inked.box(2.3, 0.1, 0.44, C.paper, 0, 0.68, 0.42);
            for (let i = 0; i < 15; i++)
                if (![2, 6, 9, 13].includes(i))
                    ticks.box(
                        0.07,
                        0.03,
                        0.24,
                        C.ink,
                        i * 0.15 - 1.05,
                        0.79,
                        0.36,
                    );
            inked.box(0.9, 0.4, 0.4, WINE, 0, 0, 1);
        },
        boxes: [[-1.3, 1.3, -0.5, 1.2, 1.2]],
    }),
    drums: own([49.8, -10.5], {
        draw({ inked }) {
            inked.cyl(0.55, 0.55, 0.5, C.red, 0, 0.1, 0.1, {
                rot: [Math.PI / 2, 0, 0],
                sides: 22,
            });
            for (const side of [-1, 1]) {
                inked.cyl(0.34, 0.34, 0.34, C.red, side * 0.5, 0.95, -0.1);
                inked.cyl(0.02, 0.02, 1.4, C.steel, side * 1.05, 0, 0);
                inked.cyl(0.42, 0.42, 0.03, GOLD, side * 1.05, 1.4, 0, {
                    rot: [0.15, 0, side * 0.12],
                });
            }
        },
        boxes: [[-1.35, 1.35, -0.4, 0.5, 1.3]],
    }),
    bass: own([55.9, -10.5], {
        draw({ inked }) {
            inked.add(new SphereGeometry(0.62, 18, 12), '#b5603a', {
                pos: [0, 0.68, 0],
                scale: [1, 1.05, 0.34],
            });
            inked.add(new SphereGeometry(0.45, 18, 12), '#b5603a', {
                pos: [0, 1.4, 0],
                scale: [1, 1, 0.36],
            });
            inked.box(0.12, 1.1, 0.1, '#2b1c36', 0, 1.5, 0.12);
            for (const side of [-1, 1])
                inked.box(0.7, 0.9, 0.5, '#8a5a3c', side * 1.05, 0, 0);
        },
        boxes: [[-1.4, 1.4, -0.35, 0.35, 1.6]],
    }),
};
const room: readonly Placed[] = [
    planks([41.5, 58, -12.5, -4.2], 0.004, '#5c5390'),
    wallX(41.4, 58.2, -12.6, 2.6, DARK),
    wallZ(41.4, -10.5, -4.2, 2, DARK),
    wallZ(41.4, -12.6, -12, 2, DARK),
];

/* Under the roof */

const loft: readonly Placed[] = [
    planks([25, 37, -12.5, -6], TOP + 0.004),
    wallX(36.9, 41.4, -12.1, 3.2, DARK),
    wallX(36.9, 41.4, -10.4, 1.2, DARK),
    wallX(24.8, 37, -12.6, 5.4, DARK),
    own([31, -5.9], {
        draw({ inked }) {
            inked.box(12, 0.1, 0.1, GOLD, 0, TOP + 0.8, 0);
            for (let x = -5.9; x < 6; x += 1.07)
                inked.box(0.07, 0.8, 0.07, GOLD, x, TOP, 0);
        },
        boxes: [[-6, 6, -0.1, 0.1, TOP + 0.8]],
    }),
    own([24.9, -9.25], {
        draw({ inked }) {
            inked.box(0.2, TOP + 2.4, 6.6, DARK, 0, 0, 0);
        },
        boxes: [[-0.1, 0.1, -3.3, 3.3, TOP + 2.4]],
    }),
    own([37.1, -8.2], {
        draw({ inked }) {
            inked.box(0.2, 0.9, 4.5, '#8a5a3c', 0, TOP, 0);
        },
        boxes: [[-0.1, 0.1, -2.3, 2.3, TOP + 0.9]],
    }),
    solid(36.9, 37.1, -12.6, -12, TOP + 2),
    // The lamps of the whole house
    ...[26.2, 36.2].map((x) =>
        own([x, -6.8], {
            draw({ inked, glow }) {
                for (const a of [0, 2.1, 4.2])
                    inked.box(
                        0.06,
                        1,
                        0.06,
                        C.ink,
                        Math.sin(a) * 0.25,
                        TOP,
                        Math.cos(a) * 0.25,
                    );
                inked.cyl(0.3, 0.42, 0.7, C.ink, 0, TOP + 0.85, 0.1, {
                    rot: [Math.PI / 2 - 0.5, 0, 0],
                });
                glow.cyl(0.34, 0.34, 0.06, '#ffe3a0', 0, TOP + 0.94, -0.28, {
                    rot: [Math.PI / 2 - 0.5, 0, 0],
                });
            },
            circles: [[0, 0, 0.42]],
        }),
    ),
];

/* Walls that sink when they stand between you and the camera */

const GROUPS: readonly Group[] = [
    {
        key: 'always',
        list: [
            ...floors,
            ...porch,
            ...wings,
            ...stage,
            ...hall,
            ...foyer,
            ...room,
            ...loft,
        ],
    },
    {
        key: 'back',
        list: [back(-1.2, DOOR.x - 0.7), doorway, back(DOOR.x + 0.7, 24.1)],
        sinks: ({ x, z }) => x < 24.5 && z < 4.9,
    },
    { key: 'painted', list: [painted], sinks: ({ z }) => z < -5.5 },
    { key: 'pillars', list: pillars },
    { key: 'doors', list: doors },
    { key: 'middle', list: middle },
    { key: 'archway', list: archway },
    {
        key: 'side',
        list: [
            wallZ(40.1, 3.6, 9.4, 2.4, PLUM),
            wallZ(40.1, 12.2, 13, 2.4, PLUM),
        ],
    },
    ...Object.entries(music).map(([key, piece]) => ({ key, list: [piece] })),
];

/** All of the house is under one roof. Only at the back door does it rain. */
const ROOF: readonly Area[] = [
    [-1, 90, -40, 4.9],
    [9, 90, 4.8, 45],
    [1.9, 4.1, 4.8, 6],
];
export const map: StreetMap = {
    place: toPlace(
        GROUPS.flatMap(({ list }) => list),
        BEGIN,
    ),
    groups: GROUPS,
    rooms: [{ area: [-1, 58, -12.5, 4.9], h: 4, front: 'back' }],
    roofs: ROOF,
    toys: [],
    puddles: [
        [6.4, 7.2, 0.8],
        [0.6, 7.6, 0.7],
    ],
    sheets: [],
    crates: CRATES,
    lamps: [
        { x: DOOR.x - 1.35, z: 5.35 },
        { x: DOOR.x + 3.9, z: 5.35 },
    ],
    shines: [{ x: DOOR.x, z: 5.2, w: 1, color: '#ffcf7a' }],
    middle: 0,
    time: [9, 0],
};
/** Used by what moves. */
export const COLORS = { WINE, WINE_DARK, GOLD };
