/*
 * The hill over the town, in metres. The road comes from the west at the bottom; everything from the
 * stone steps on lies 1.2 higher (`H`). Then it goes east: the meadow, the water tank, the antenna
 * garden. From there three courts with a gate each lead north to the foot of the tower.
 */
import { CircleGeometry, TorusGeometry } from 'three';
import type { Box } from '@/features/town/engine/walk';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import type { Group, StreetMap } from '../../../street/chapter';
import {
    bin,
    drawn,
    ground,
    own,
    paving,
    round,
    wallX,
    wallZ,
} from '../../../street/data/parts';
import { ball } from '../../../street/engine/models';
import type { Area, Spot } from '../../../street/logic/spot';
import { bed, CREAM, INK, speaker, STONE } from './pieces';

export const H = 1.2;
const GRASS = '#7fa886';
const PATH = '#c9b3cf';
const HEDGE = '#5f8f74';

/** The same piece, on the hill. */
function up(placed: Placed): Placed {
    if (placed.piece !== 'own') return placed;
    const { options } = placed;
    return {
        ...placed,
        options: {
            ...options,
            draw: (world) =>
                world.inked.at(0, H, 0, 0, () => options.draw(world)),
        },
    };
}

/** Where the middle of the gates is, and how far north each of them stands. */
export const GATE = { x: 55.5, half: 1.5, z: [-23.5, -30, -36.5] } as const;
export const COURT = { x0: 51, x1: 60, south: -17 } as const;
/** The place at the foot of the tower. */
export const FOOT: Area = [48.5, 62.5, -46, -36.5];
export const TOWER: Spot = { x: 59, z: -43.4 };
export const BOARD: Spot = { x: 53, z: -45.3 };
export const TANK: Spot = { x: 30, z: -18.6 };
/** At the top of the stone steps it is locked. */
export const LOCK: Box = [10.4, 13.6, -7.1, -6.9, 2];
export const gateBox = (i: number): Box => [
    GATE.x - GATE.half,
    GATE.x + GATE.half,
    GATE.z[i] - 0.12,
    GATE.z[i] + 0.12,
    2.2,
];

export const passed = (i: number, { z }: Spot) => z < GATE.z[i] - 0.5;

const walls = (x0: number, x1: number, z: number, h = 0.8, color?: string) =>
    up(wallX(x0, x1, z, h, color));
const sides = (x: number, z0: number, z1: number, h = 0.8, color?: string) =>
    up(wallZ(x, z0, z1, h, color));

/** Dark and thick, higher than a rabbit. */
const hedge = (x0: number, x1: number, z0: number, z1: number, h = 1.5) =>
    up(
        own(
            [(x0 + x1) / 2, (z0 + z1) / 2],
            {
                draw({ inked, random }) {
                    const [w, d] = [x1 - x0, z1 - z0];
                    inked.box(w, h * 0.8, d, HEDGE, 0, 0, 0);
                    const long = Math.max(w, d);
                    for (let i = 0; i < long * 1.7; i++) {
                        const k = (i + 0.5) / (long * 1.7) - 0.5;
                        inked.blob(
                            random(0.34, 0.5),
                            i % 2 ? HEDGE : '#4f7d68',
                            w > d ? k * w : 0,
                            h * 0.82,
                            w > d ? 0 : k * d,
                            { facets: 1 },
                        );
                    }
                },
                boxes: [
                    [
                        (x0 - x1) / 2,
                        (x1 - x0) / 2,
                        (z0 - z1) / 2,
                        (z1 - z0) / 2,
                        h,
                    ],
                ],
            },
            Math.round(x0 * 3 + z0),
        ),
    );

const tree = (x: number, z: number, high: boolean, seed: number): Placed => {
    const piece = own(
        [x, z],
        {
            draw({ inked, random }) {
                const h = random(1.5, 2.1);
                inked.cyl(0.1, 0.16, h, '#8a5a44', 0, 0, 0, { sides: 7 });
                for (const [dx, dy, r] of [
                    [0, 0.5, 0.95],
                    [0.55, 0.15, 0.62],
                    [-0.5, 0.25, 0.66],
                ])
                    inked.blob(
                        r * random(0.9, 1.1),
                        seed % 3 ? '#6d9a78' : '#8fb98a',
                        dx,
                        h + dy,
                        dx * 0.4,
                        { facets: 1 },
                    );
            },
            circles: [[0, 0, 0.25]],
        },
        seed,
    );
    return high ? up(piece) : piece;
};

const FLIGHT = 12;
/** From the road up to `H`. Long ones are a ramp, short ones are steps of stone. */
const flight = (x0: number, x1: number, z0: number, color: string, d: number) =>
    Array.from({ length: FLIGHT }, (_, i) =>
        ground(x0, x1, z0 - d * (i + 1), z0 - d * i, {
            h: (H / FLIGHT) * (i + 1),
            color,
        }),
    );

const tank = up(
    own([TANK.x, TANK.z], {
        draw({ inked, sign }) {
            for (const [x, z] of [
                [-1.2, -1.2],
                [1.2, -1.2],
                [-1.2, 1.2],
                [1.2, 1.2],
            ])
                inked.cyl(0.13, 0.13, 1.1, C.steel, x, 0, z, { sides: 8 });
            inked.cyl(1.9, 1.9, 2, C.teal, 0, 1, 0, { sides: 22 });
            inked.cyl(0.1, 2.05, 0.7, C.red, 0, 3, 0, { sides: 22 });
            for (const y of [1.2, 2.6])
                inked.add(new TorusGeometry(1.92, 0.05, 6, 26), CREAM, {
                    pos: [0, y, 0],
                    rot: [Math.PI / 2, 0, 0],
                });
            for (let i = 0; i < 5; i++)
                inked.box(0.5, 0.05, 0.05, INK, 0.9, 0.3 + i * 0.5, 1.75);
            sign('NƯỚC', 1.2, 0.5, -0.3, 2, 1.95, {
                background: CREAM,
                color: INK,
            });
        },
        circles: [[0, 0, 1.95]],
    }),
);

/** Where old paper is kept: full up to the door. */
const store = up(
    own([35, -14.9], {
        draw({ inked, sign, random }) {
            inked.box(5.6, 2.1, 2.9, C.clay, 0, 0, 0);
            inked.box(6.1, 0.16, 3.3, C.red, 0, 2.1, 0, { rot: [0.05, 0, 0] });
            inked.box(2, 1.7, 0.1, INK, -0.6, 0, 1.46);
            for (let i = 0; i < 16; i++)
                inked.box(
                    random(0.4, 0.6),
                    0.16,
                    0.4,
                    i % 2 ? '#fffaf0' : '#f1e2c6',
                    -1.3 + (i % 4) * 0.47,
                    Math.floor(i / 4) * 0.17,
                    1.5 + random(0, 0.12),
                );
            sign('KHO GIẤY', 1.9, 0.42, -0.6, 1.95, 1.5, {
                background: C.butter,
                color: INK,
            });
        },
        boxes: [[-2.8, 2.8, -1.45, 1.75, 2.2]],
    }),
);

const antenna = (x: number, z: number, h: number, dish: boolean) =>
    up(
        own([x, z], {
            draw({ inked }) {
                inked.cyl(0.3, 0.36, 0.2, STONE, 0, 0, 0, { sides: 8 });
                inked.cyl(0.05, 0.08, h, C.steel, 0, 0.1, 0, { sides: 8 });
                if (dish) {
                    inked.cyl(0.62, 0.14, 0.3, CREAM, 0, h, 0.1, {
                        rot: [0.9, 0, 0.3],
                        sides: 18,
                    });
                    inked.add(ball(0.08, 8), C.red, {
                        pos: [-0.1, h + 0.4, 0.5],
                    });
                } else
                    for (let i = 0; i < 4; i++)
                        inked.box(
                            1.1 - i * 0.2,
                            0.05,
                            0.05,
                            i % 2 ? C.red : CREAM,
                            0,
                            h - 0.1 - i * 0.32,
                            0,
                            { rot: [0, i * 0.5, 0] },
                        );
            },
            circles: [[0, 0, 0.36]],
        }),
    );

const lamp = (x: number, z: number, high = true) => {
    const piece = own([x, z], {
        draw({ inked, glow }) {
            inked.cyl(0.05, 0.08, 1.9, INK, 0, 0, 0, { sides: 8 });
            glow.add(ball(0.2, 12), C.sun, { pos: [0, 2.05, 0] });
            inked.cyl(0.04, 0.24, 0.14, INK, 0, 2.2, 0, { sides: 10 });
        },
        circles: [[0, 0, 0.1]],
    });
    return high ? up(piece) : piece;
};

/** Two posts, a beam with two loudspeakers: it asks. */
const frame = (z: number) =>
    up(
        own([GATE.x, z], {
            draw({ inked, glow }) {
                for (const s of [-1, 1]) {
                    const x = s * (GATE.half + 0.25);
                    inked.box(0.5, 2.6, 0.5, C.butter, x, 0, 0);
                    inked.box(0.64, 0.14, 0.64, CREAM, x, 2.6, 0);
                    inked.cyl(0.3, 0.09, 0.4, C.pink, x, 2.95, 0.25, {
                        rot: [Math.PI / 2, 0, 0],
                    });
                    inked.cyl(0.25, 0.25, 0.02, INK, x, 3.13, 0.46, {
                        rot: [Math.PI / 2, 0, 0],
                    });
                }
                inked.box(GATE.half * 2, 0.5, 0.2, C.teal, 0, 2.2, 0);
                for (const x of [-0.9, -0.45, 0, 0.45, 0.9])
                    glow.box(0.2, 0.2, 0.04, C.sun, x, 2.35, 0.1);
            },
            boxes: [-1, 1].map((s): Box => [
                s * (GATE.half + 0.25) - 0.25,
                s * (GATE.half + 0.25) + 0.25,
                -0.25,
                0.25,
                2.6,
            ]),
        }),
    );
/** A court in front of gate `i`, open in the south. */
const court = (i: number): Placed[] => {
    const south = i ? GATE.z[i - 1] : COURT.south;
    const z = GATE.z[i];
    return [
        up(wallX(COURT.x0, GATE.x - 2, z, 1.5)),
        up(wallX(GATE.x + 2, COURT.x1, z, 1.5)),
        frame(z),
        // The first one has its way in here
        sides(COURT.x0, i ? z : -20.8, south, 0.9),
        sides(COURT.x1, z, south, 0.9),
    ];
};

const tower = up(
    own([TOWER.x, TOWER.z], {
        draw({ inked, glow, sign }) {
            inked.cyl(2.5, 2.7, 0.3, STONE, 0, 0, 0, { sides: 24 });
            inked.cyl(1.6, 2.2, 12, C.pink, 0, 0.3, 0, { sides: 24 });
            for (const y of [3, 6.2, 9.4])
                inked.add(
                    new TorusGeometry(2.24 - y * 0.05, 0.09, 6, 30),
                    CREAM,
                    { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0] },
                );
            inked.box(1.1, 1.9, 0.2, C.teal, 0, 0.3, 2.12);
            glow.add(new CircleGeometry(0.28, 18), C.sun, {
                pos: [0, 1.65, 2.24],
            });
            // Steps that go round it
            for (let i = 0; i < 30; i++) {
                const a = 0.9 + i * 0.3;
                const r = 2.3 - i * 0.012;
                inked.box(
                    0.5,
                    0.1,
                    0.9,
                    CREAM,
                    Math.sin(a) * r,
                    0.5 + i * 0.3,
                    Math.cos(a) * r,
                    { rot: [0, a, 0] },
                );
            }
            sign('ĐÀI PHÁT THANH', 2.3, 0.46, 0, 2.7, 2.22, {
                background: CREAM,
                color: INK,
            });
        },
        circles: [[0, 0, 2.75]],
    }),
);
/** Five clips wait for five sentences. */
const board = up(
    own([BOARD.x, BOARD.z], {
        draw({ inked }) {
            for (const x of [-1.5, 1.5])
                inked.box(0.14, 2.5, 0.14, C.wood, x, 0, -0.08);
            inked.box(3.4, 1.9, 0.1, '#8a5a6c', 0, 0.55, 0);
            inked.box(3.6, 0.12, 0.2, C.wood, 0, 2.45, 0);
        },
        boxes: [[-1.7, 1.7, -0.15, 0.15, 2.4]],
    }),
);

const always: readonly Placed[] = [
    // The road, the steps, and the way round
    ground(-4, 24, 1, 6),
    paving(-4, 24, 1, 6),
    ...flight(10.4, 13.6, 1, '#d9c7d6', 0.45),
    ground(10.4, 13.6, -8, 1 - FLIGHT * 0.45, { h: H, color: PATH }),
    ...flight(20, 24, 1, '#c3adc9', 8 / FLIGHT),
    // The meadow, and round the tank
    ground(10.4, 32, -15, -7, { h: H, color: PATH }),
    ground(26, 34, -24, -15, { h: H, color: PATH }),
    ground(34, 38, -24, -20, { h: H, color: PATH }),
    // The yard of the paper store
    ground(32, 38.2, -15, -8, { h: H, color: PATH }),
    // The antenna garden and its two ways out
    ground(38, 44, -24, -14, { h: H, color: PATH }),
    ground(44, 51, -23.6, -20.8, { h: H, color: '#a794b8' }),
    ground(44, 49.4, -17.2, -14.4, { h: H, color: PATH }),
    ground(COURT.x0, COURT.x1, GATE.z[2], COURT.south, { h: H, color: PATH }),
    ground(...FOOT, { h: H, color: PATH }),
    // Green all around
    ground(-30, -4.2, 0.9, 6.1, { h: -0.03, walkable: false }),
    ground(-30, 10.3, -7, 0.9, { h: 0.5, walkable: false, color: GRASS }),
    ground(13.7, 19.9, -7, 0.9, { h: 0.6, walkable: false, color: GRASS }),
    ground(24.1, 100, -8, 24, { h: 0.5, walkable: false, color: GRASS }),
    ground(-30, 24.1, 6.1, 24, { h: -0.03, walkable: false, color: GRASS }),
    ground(-30, 100, -75, -7, { h: H - 0.06, walkable: false, color: GRASS }),
    bin(3, 1.7),
    speaker(17, 1.9),
    lamp(6.4, 1.5, false),
    lamp(19.3, 5.3, false),
    lamp(25.6, -14.4),
    lamp(31.3, -7.6),
    lamp(37.4, -23.5),
    // Bright, on the wrong side
    lamp(44.6, -14.8),
    lamp(46.9, -16.8),
    lamp(48.9, -14.8),
    lamp(51.5, -17.5),
    lamp(59.5, -29.4),
    lamp(51.5, -36),
    lamp(50, -37.4),
    lamp(61.8, -37.2),
    up(bed(16, -10.4, 1, 3)),
    antenna(40.1, -17.4, 2.6, true),
    antenna(42.6, -20, 3.1, false),
    antenna(39.2, -22.6, 2.4, false),
    antenna(41.4, -14.9, 2.2, true),
    up(round(36.9, -9.2, 0.55)),
    ...(
        [
            [-2, 8.5, false],
            [5, 9.5, false],
            [14, 8.6, false],
            [22, 9.4, false],
            [28, 2, false],
            [33, -3, false],
            [45, -8, false],
            [52, -12, false],
            [3, -3, false],
            [7, -5.5, false],
            [16.6, -3.6, false],
            [5, -12, true],
            [14, -19, true],
            [21, -18.5, true],
            [24, -24, true],
            [32, -27, true],
            [41, -27.5, true],
            [47, -29, true],
            [46, -38, true],
            [64, -22, true],
            [66, -33, true],
            [45, -47, true],
            [53, -50, true],
            [66, -46, true],
        ] as const
    ).map(([x, z, high], i) => tree(x, z, high, i + 1)),
];

const alone = (name: string, ...list: Placed[]): Group => ({ key: name, list });
const groups: readonly Group[] = [
    { key: 'always', list: always },
    // Along the road
    alone('west', wallZ(-4.1, 1, 6.2, 0.8)),
    alone('south', wallX(-4, 24.2, 6.1, 0.6)),
    alone('east', wallZ(24.1, -7, 6.2, 1.5)),
    alone('road1', wallX(-4, 10.4, 0.9, 1)),
    alone('road2', wallX(13.6, 20, 0.9, 1)),
    alone('steps', wallZ(10.3, -7, 1, 1.9), wallZ(13.7, -7, 1, 1.9)),
    alone('ramp', wallZ(19.9, -7, 1, 1.9)),
    alone(
        'lock',
        drawn(
            ({ inked }) => {
                for (let i = 0; i < 12; i++)
                    inked.box(0.06, 1.7, 0.06, INK, (i - 5.5) * 0.27, H, 0);
                for (const y of [0.3, 1.4])
                    inked.box(3.2, 0.1, 0.1, INK, 0, H + y, 0);
                // You see from far down that nobody gets through.
                inked.box(0.62, 0.5, 0.22, C.sun, 0, H + 0.62, 0.14);
                inked.add(new TorusGeometry(0.2, 0.06, 8, 18), C.steel, {
                    pos: [0, H + 1.18, 0.14],
                });
                inked.box(0.09, 0.2, 0.03, INK, 0, H + 0.76, 0.27);
            },
            [12, -7],
        ),
        own([12, -7], { draw: () => {}, boxes: [[-1.6, 1.6, -0.1, 0.1, 2]] }),
    ),
    // The meadow
    alone('meadowS1', walls(13.6, 20, -6.9)),
    alone('meadowS2', walls(24, 32, -6.9)),
    alone('meadowW', sides(10.3, -15, -7)),
    alone('meadowN', walls(10.3, 26, -15.1)),
    // Nobody sees what is behind the tank before they go there.
    alone('tank', tank),
    alone('tankW', sides(25.9, -24, -15)),
    alone('tankN', walls(25.9, 38, -24.1)),
    alone('store', store),
    alone('storeS', walls(32, 38.2, -7.9), sides(31.9, -7.9, -6.9)),
    alone('storeE', sides(38.3, -14, -7.9, 1.2)),
    alone('storeN', walls(33.9, 38.2, -19.9, 1.2), sides(33.9, -19.9, -15)),
    alone('gardenW', sides(37.9, -19.9, -14, 1.2)),
    // The antenna garden
    alone('gardenS', walls(38, 44.1, -13.9)),
    alone('gardenN', walls(38, 44, -24.1)),
    alone('gardenE', sides(44.1, -20.7, -17.3, 1.2)),
    // To the left it is dark between high hedges.
    alone('leftN', hedge(44, 51, -24.3, -23.7, 1.9)),
    alone('leftS', hedge(44, 51, -20.7, -20.1, 1.6)),
    // To the right it is bright, and the bridge is broken.
    alone('rightN', walls(44, 49.5, -17.3)),
    alone('rightS', walls(44, 49.5, -14.3)),
    alone(
        'broken',
        up(
            own([49.5, -15.8], {
                draw({ inked }) {
                    for (const z of [-1, 0, 1])
                        inked.box(
                            0.9,
                            0.08,
                            0.5,
                            C.wood,
                            0.3 + Math.abs(z) * 0.2,
                            -0.1 - Math.abs(z) * 0.1,
                            z * 0.7,
                            { rot: [z * 0.3, z * 0.4, -0.5] },
                        );
                    inked.box(0.1, 0.5, 3, C.red, -0.1, 0.35, 0);
                    for (const z of [-1, 0, 1])
                        inked.box(0.11, 0.5, 0.4, CREAM, -0.1, 0.35, z);
                },
                boxes: [[-0.15, 0.05, -1.5, 1.5, 1]],
            }),
        ),
    ),
    // The courts
    // A gate that you have gone through must not stand before you.
    ...[0, 1, 2].map((i) => ({
        ...alone(`court${i}`, ...court(i)),
        sinks: (you: Spot) => passed(i, you),
    })),
    alone('court', walls(COURT.x0, COURT.x1, COURT.south + 0.1)),
    alone('courtW', sides(COURT.x0, -23.7, -23.5)),
    // The foot of the tower
    alone('footS1', walls(48.4, 51, -36.4, 1.1)),
    alone('footS2', walls(60, 62.6, -36.4, 1.1)),
    alone('footW', sides(48.4, -46, -36.4, 1.1)),
    alone('footE', sides(62.6, -46, -36.4, 1.1)),
    alone('footN', walls(48.4, 62.6, -46.1, 1.4)),
    alone('tower', tower),
    alone('board', board),
];

export const hillMap = (
    at: StreetMap['place']['spawn'],
    own: Partial<StreetMap>,
): StreetMap => ({
    place: toPlace(
        groups.flatMap(({ list }) => list),
        at,
    ),
    groups,
    rooms: [],
    roofs: [],
    toys: [],
    puddles: [[-60, -60, 0.5]],
    sheets: [],
    crates: [],
    lamps: [{ x: 6.4, z: 1.5, pole: true }],
    shines: [{ x: 6.4, z: 2.5, w: 2, color: '#ffcf7a' }],
    middle: -20,
    dry: true,
    ...own,
});
