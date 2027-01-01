/** The five carriages as they stand there, open to the south like a doll's house. */
import {
    CylinderGeometry,
    SphereGeometry,
    TorusGeometry,
    type BufferGeometry,
} from 'three';
import type { Batch } from '@/features/town/engine/batch';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import type { Group, StreetMap } from '../../../street/chapter';
import { drawn, ground, own, solid } from '../../../street/data/parts';
import { make } from '../../../street/engine/models';
import {
    BEGIN,
    BOOTH,
    CARS,
    CLOCK,
    CORDS,
    HANDLE,
    HOURGLASS,
    LIST,
    LOCKER,
    GAP,
    LONG,
    RACK,
    SIDE,
    TABLES,
    WINDOWS,
} from './map';
import { AFTERNOON } from './sky';

export const PAINT = {
    wine: '#8c2f4b',
    wineDark: '#6b2038',
    wood: '#b87a52',
    woodDark: '#8a5238',
    gold: '#f0b93f',
    green: '#2f6b5a',
    seat: '#c23b55',
    seatDark: '#9c2943',
    cloth: '#fff4e6',
    steel: '#d5d3dd',
    iron: '#4a3a55',
} as const;
const P = PAINT;
const TALL = 2.35;
const SILL = 0.85;
const HEAD = 1.78;

const FLOORS = ['#c08a68', '#a9574f', '#a83f55', '#d8cfd6', '#a8775a'];
const WALLS = ['#9a4a55', '#9a4a55', '#8a3b4f', '#8fb0a8', '#8a6a5a'];

/** Where you walk, and a carpet down the middle. */
const floors: readonly Placed[] = CARS.flatMap((car, i) => {
    const x0 = i * LONG;
    return [
        ground(x0, x0 + LONG, -SIDE - 0.1, SIDE + 0.1, { color: FLOORS[i] }),
        drawn(
            ({ ticks }) => {
                if (car <= 3) {
                    ticks.box(8.6, 0.006, 1.3, '#8f2743', 0, 0.004, 0);
                    for (const z of [-0.58, 0.58])
                        ticks.box(8.6, 0.008, 0.05, P.gold, 0, 0.005, z);
                } else if (car === 4)
                    for (let n = 0; n < 9; n++)
                        for (let m = n % 2; m < 4; m += 2)
                            ticks.box(
                                1,
                                0.006,
                                1,
                                '#a9a0b4',
                                n - 4,
                                0.004,
                                m - 1.5,
                            );
                else
                    for (let z = -1.8; z < 2; z += 0.45)
                        ticks.box(9.6, 0.006, 0.025, '#6b4434', 0, 0.004, z);
            },
            [x0 + LONG / 2, 0],
        ),
    ];
});

/** The wall to the north, with holes where the windows are. */
const north = (car: number): Placed => {
    const x0 = (car - 1) * LONG;
    const color = WALLS[car - 1];
    const own_ = WINDOWS.filter(([x]) => x > x0 && x < x0 + LONG);
    return own([x0 + LONG / 2, -SIDE - 0.05], {
        draw({ inked, ticks, glow }) {
            const at = (x: number) => x - x0 - LONG / 2;
            inked.box(LONG, SILL, 0.14, P.woodDark, 0, 0, 0);
            inked.box(LONG, 0.08, 0.2, P.wood, 0, SILL, 0.02);
            inked.box(LONG, TALL - HEAD, 0.14, color, 0, HEAD, 0);
            inked.box(LONG, 0.1, 0.22, P.gold, 0, TALL, 0);
            for (let x = -4.6; x < 4.9; x += 0.62)
                ticks.box(0.02, 0.6, 0.012, '#5b3040', x, 0.12, 0.075);
            let from = -LONG / 2;
            for (const [x, w] of [...own_, [x0 + LONG, 0] as const]) {
                const to = at(x) - w / 2;
                if (to > from)
                    inked.box(
                        to - from,
                        HEAD - SILL,
                        0.14,
                        color,
                        (from + to) / 2,
                        SILL,
                        0,
                    );
                from = at(x) + w / 2;
            }
            for (const [x, w] of own_) {
                const m = at(x);
                for (const s of [-1, 1]) {
                    inked.box(
                        0.08,
                        0.95,
                        0.18,
                        P.gold,
                        m + (s * w) / 2,
                        SILL,
                        0,
                    );
                    // Curtains, tied in the middle
                    inked.box(
                        0.2,
                        0.5,
                        0.07,
                        P.seat,
                        m + s * (w / 2 - 0.14),
                        1.38,
                        0.12,
                    );
                    inked.box(
                        0.13,
                        0.48,
                        0.07,
                        P.seat,
                        m + s * (w / 2 - 0.1),
                        0.92,
                        0.12,
                    );
                    ticks.box(
                        0.15,
                        0.04,
                        0.02,
                        P.gold,
                        m + s * (w / 2 - 0.1),
                        1.37,
                        0.165,
                    );
                }
                inked.box(w + 0.1, 0.08, 0.18, P.gold, m, HEAD - 0.02, 0);
            }
            // Lamps between the windows
            for (const x of [-3.4, 0.6, 3.1]) {
                if (
                    own_.some(
                        ([w, wide]) => Math.abs(at(w) - x) < wide / 2 + 0.2,
                    )
                )
                    continue;
                inked.box(0.06, 0.06, 0.2, P.gold, x, 2, 0.12);
                glow.add(new SphereGeometry(0.1, 10, 8), C.glassLit, {
                    pos: [x, 2.1, 0.24],
                });
            }
        },
        boxes: [[-LONG / 2, LONG / 2, -0.1, 0.1, TALL]],
    });
};

/** You look over this one. Outside it has the colours of the train, and its wheels. */
const south = (car: number): Placed =>
    own([(car - 0.5) * LONG, SIDE + 0.1], {
        draw({ inked, ticks }) {
            inked.box(LONG, 0.5, 0.16, P.wine, 0, 0, 0);
            inked.box(LONG, 0.07, 0.24, P.gold, 0, 0.5, 0);
            inked.box(LONG - 0.14, 0.62, 0.14, P.green, 0, -0.66, 0.02);
            ticks.box(LONG - 0.5, 0.04, 0.01, P.gold, 0, -0.14, 0.1);
            for (const x of [-3.6, -2.5, 2.5, 3.6]) {
                inked.cyl(0.36, 0.36, 0.1, P.iron, x, -0.95, 0.16, {
                    rot: [Math.PI / 2, 0, 0],
                    sides: 18,
                });
                inked.cyl(0.1, 0.1, 0.06, P.steel, x, -0.92, 0.24, {
                    rot: [Math.PI / 2, 0, 0],
                    sides: 10,
                });
            }
            inked.box(0.16, 1.2, 0.3, P.iron, LONG / 2, -0.66, -0.1);
        },
        boxes: [[-LONG / 2, LONG / 2, -0.1, 0.1, 0.5]],
    });

/** Between two carriages: high at the back, low in front, so you see who comes. */
const between = (x: number): Placed =>
    own([x, 0], {
        draw({ inked, ticks }) {
            const long = SIDE - GAP;
            const z = (SIDE + GAP) / 2;
            inked.box(0.16, TALL, long, P.wine, 0, 0, -z);
            inked.box(0.24, 0.1, long + 0.06, P.gold, 0, TALL, -z);
            inked.box(0.16, 0.75, long, P.wine, 0, 0, z);
            inked.box(0.24, 0.08, long + 0.06, P.gold, 0, 0.75, z);
            for (const s of [-1, 1])
                inked.box(
                    0.24,
                    s < 0 ? TALL : 0.9,
                    0.12,
                    P.woodDark,
                    0,
                    0,
                    s * GAP,
                );
            ticks.box(0.5, 0.01, GAP * 2, P.iron, 0, 0.008, 0);
        },
        boxes: [
            [-0.1, 0.1, -SIDE, -GAP, TALL],
            [-0.1, 0.1, GAP, SIDE, 0.8],
        ],
    });
const end = (x: number): Placed =>
    own([x, 0], {
        draw({ inked }) {
            inked.box(0.18, 1.5, SIDE - 0.1, P.wine, 0, 0, -SIDE / 2);
            inked.box(0.18, 0.75, SIDE + 0.1, P.wine, 0, 0, SIDE / 2);
            inked.box(0.26, 0.08, SIDE - 0.1, P.gold, 0, 1.5, -SIDE / 2);
            inked.box(0.26, 0.08, SIDE + 0.1, P.gold, 0, 0.75, SIDE / 2);
        },
        boxes: [[-0.1, 0.1, -SIDE, SIDE, 1.5]],
    });

/** A long seat along a window, or with its back to you. */
const seat = (x0: number, x1: number, side: -1 | 1): Placed => {
    const w = x1 - x0;
    return own([(x0 + x1) / 2, side * (SIDE - 0.36)], {
        draw({ inked, ticks }) {
            inked.box(w, 0.32, 0.56, P.woodDark, 0, 0, 0);
            inked.box(w, 0.14, 0.62, P.seat, 0, 0.32, 0);
            if (side < 0) inked.box(w, 0.42, 0.14, P.seat, 0, 0.44, -0.24);
            else inked.box(w, 0.2, 0.12, P.seat, 0, 0.44, 0.22);
            for (const s of [-1, 1])
                inked.box(0.09, 0.62, 0.62, P.wood, s * (w / 2 - 0.02), 0, 0);
            for (let x = 0.62 - w / 2; x < w / 2 - 0.3; x += 0.62)
                ticks.box(0.02, 0.012, 0.5, P.seatDark, x, 0.465, 0.02);
        },
        boxes: [[-w / 2, w / 2, -0.32, 0.32, 0.5]],
    });
};

const rack = (x0: number, x1: number, full = true): Placed =>
    drawn(
        ({ inked }) => {
            const w = x1 - x0;
            for (const z of [-0.12, 0.04, 0.2])
                inked.box(w, 0.035, 0.035, P.gold, 0, 0, z);
            inked.box(w, 0.05, 0.04, P.gold, 0, 0.14, 0.2);
            for (let x = 0.1 - w / 2; x <= w / 2; x += (w - 0.2) / 3)
                inked.box(0.03, 0.16, 0.36, P.gold, x, 0, 0.04);
            if (!full) return;
            inked.box(0.5, 0.26, 0.28, C.teal, -w * 0.22, 0.05, 0);
            inked.box(0.06, 0.28, 0.3, P.woodDark, -w * 0.22, 0.045, 0);
            inked.cyl(0.13, 0.13, 0.5, C.sun, w * 0.2, 0.05, 0, {
                rot: [0, 0, Math.PI / 2],
            });
        },
        [(x0 + x1) / 2, RACK.z],
    );
/** `drawn` stands on the floor, so things up there are lifted. */
const lifted = (placed: Placed, y: number): Placed => {
    const { draw } = (placed as Extract<Placed, { piece: 'own' }>).options;
    return {
        ...placed,
        options: {
            draw: (world) => world.inked.at(0, y, 0, 0, () => draw(world)),
        },
    } as Placed;
};

const first: readonly Placed[] = [
    seat(6.3, 8.3, -1),
    seat(4.2, 8.6, 1),
    lifted(rack(6.3, 7.9), RACK.y),
    // The step you came in by
    drawn(
        ({ inked, ticks }) => {
            inked.box(1.3, 0.05, 0.3, P.iron, 0, 0, 0.05);
            ticks.box(1, 0.008, 0.6, P.gold, 0, 0.006, -0.5);
        },
        [BEGIN.x, SIDE - 0.25],
    ),
    // His room: a desk, a hook for the lantern, a curtain
    own([(BOOTH[0] + BOOTH[1]) / 2, -1.5], {
        draw({ inked, ticks, glow }) {
            const w = BOOTH[1] - BOOTH[0];
            for (const s of [-1, 1])
                inked.box(0.09, 1.25, 1.1, P.green, (s * w) / 2, 0, -0.02);
            inked.box(w * 0.62, 0.72, 0.5, P.wood, -w * 0.12, 0, -0.28);
            inked.box(w * 0.68, 0.06, 0.6, P.woodDark, -w * 0.12, 0.72, -0.28);
            inked.box(0.34, 0.03, 0.26, C.paper, -w * 0.2, 0.78, -0.2, {
                rot: [0, 0.2, 0],
            });
            for (let i = 0; i < 4; i++)
                ticks.box(
                    0.24,
                    0.004,
                    0.01,
                    '#8f7f95',
                    -w * 0.2,
                    0.815,
                    -0.28 + i * 0.05,
                );
            inked.cyl(0.05, 0.05, 0.12, C.blue, w * 0.06, 0.78, -0.3);
            inked.cyl(0.05, 0.07, 0.04, P.gold, -w * 0.4, 0.78, -0.3);
            glow.add(new SphereGeometry(0.09, 10, 8), C.glassLit, {
                pos: [-w * 0.4, 0.92, -0.3],
            });
            inked.box(0.3, 1.1, 0.1, '#4f7fc4', w * 0.42, 0.1, 0.4);
        },
        boxes: [[-1.3, 1.3, -0.6, 0.5, 1.25]],
    }),
    drawn(
        ({ inked, ticks }) => {
            inked.box(0.5, 0.66, 0.06, P.cloth, 0, 1, 0);
            ticks.box(0.42, 0.06, 0.01, C.red, 0, 1.55, 0.036);
            inked.box(0.13, 0.13, 0.1, P.iron, 0, 1.2, 0.06);
        },
        [HANDLE.x, -SIDE + 0.06],
    ),
];
const second: readonly Placed[] = [
    seat(11.2, 19.1, -1),
    seat(11.2, 14, 1),
    seat(15.6, 19.1, 1),
    lifted(rack(11.3, 13.3), RACK.y),
    lifted(rack(14.4, 16.1, false), RACK.y),
];

const table = (i: number): Placed => {
    const { x, z } = TABLES[i];
    return own([x, z], {
        draw({ inked, ticks, sign }) {
            inked.cyl(0.05, 0.08, 0.66, P.gold, 0, 0, 0);
            inked.box(0.98, 0.05, 0.72, P.cloth, 0, 0.66, 0);
            inked.box(1, 0.2, 0.74, P.cloth, 0, 0.5, 0);
            for (const s of [-1, 1]) {
                inked.box(0.34, 0.4, 0.44, P.wood, s * 0.78, 0, 0);
                inked.box(0.38, 0.1, 0.48, P.seat, s * 0.78, 0.38, 0);
                inked.box(0.09, 0.5, 0.48, P.seat, s * 0.95, 0.44, 0);
            }
            inked.cyl(0.05, 0.035, 0.14, C.sky, 0.02, 0.71, -0.2);
            for (const [dx, c] of [
                [-0.05, C.pink],
                [0.05, C.blush],
                [0, C.sun],
            ] as const)
                inked.blob(0.06, c, dx, 0.9, -0.2, { facets: 1 });
            for (const s of [-1, 1]) {
                inked.cyl(0.11, 0.09, 0.02, C.paper, s * 0.28, 0.71, 0.1);
                ticks.box(0.02, 0.006, 0.18, P.steel, s * 0.43, 0.715, 0.1);
            }
            inked.box(0.2, 0.18, 0.05, P.woodDark, 0, 0.71, 0.24);
            sign(`${i + 1}`, 0.17, 0.15, 0, 0.8, 0.27, {
                background: P.gold,
            });
        },
        boxes: [[-1, 1, -0.38, 0.38, 0.75]],
    });
};
const third: readonly Placed[] = [
    ...TABLES.map((_, i) => table(i)),
    // A board for the great clock; the clock itself moves
    drawn(
        ({ inked }) => {
            inked.box(1.7, 1.55, 0.06, P.woodDark, 0, 0.75, 0);
            inked.add(new TorusGeometry(0.64, 0.085, 8, 30), P.gold, {
                pos: [0, CLOCK.y, 0.06],
            });
            for (let i = 0; i < 8; i++)
                inked.blob(
                    0.09,
                    P.gold,
                    Math.sin((i * Math.PI) / 4) * 0.72,
                    CLOCK.y + Math.cos((i * Math.PI) / 4) * 0.72,
                    0.06,
                    { facets: 1 },
                );
        },
        [CLOCK.x, CLOCK.z - 0.02],
    ),
    own([HOURGLASS.x, HOURGLASS.z], {
        draw({ inked }) {
            inked.box(0.8, 0.66, 0.6, P.wood, 0, 0, 0);
            inked.box(0.9, 0.06, 0.7, P.woodDark, 0, 0.66, 0);
            for (const [i, c] of [C.red, C.teal, C.sun, C.blue].entries())
                inked.box(0.1, 0.34, 0.1, c, -0.2 + i * 0.13, 0.14, 0.27);
        },
        boxes: [[-0.45, 0.45, -0.36, 0.36, 0.75]],
    }),
    seat(21.2, 24.6, 1),
];

const worktop = (x0: number, x1: number): Placed => {
    const w = x1 - x0;
    return own([(x0 + x1) / 2, -1.62], {
        draw({ inked, ticks }) {
            inked.box(w, 0.82, 0.8, '#e9dcea', 0, 0, 0);
            inked.box(w + 0.06, 0.08, 0.9, P.steel, 0, 0.82, 0.02);
            for (let x = 0.7 - w / 2; x < w / 2; x += 0.95) {
                ticks.box(0.02, 0.7, 0.01, P.iron, x, 0.06, 0.405);
                ticks.box(0.2, 0.03, 0.02, P.gold, x - 0.45, 0.62, 0.41);
            }
        },
        boxes: [[-w / 2, w / 2, -0.45, 0.45, 0.9]],
    });
};
const fourth: readonly Placed[] = [
    worktop(32.2, 39.7),
    drawn(
        ({ inked, glow, ticks }) => {
            // The stove under the pot, and pans over it
            inked.box(1.1, 0.06, 0.74, P.iron, 0, 0.9, 0);
            inked.box(0.9, 0.5, 0.05, P.iron, 0, 0.18, 0.43);
            glow.box(0.66, 0.22, 0.03, '#ff9a4a', 0, 0.3, 0.46);
            inked.box(3.2, 0.05, 0.05, P.gold, 1, 2.05, -0.2);
            for (const [i, c] of [P.iron, C.clay, P.steel, C.clay].entries()) {
                const x = -0.3 + i * 0.75;
                inked.cyl(0.17, 0.15, 0.06, c, x, 1.66, -0.2, {
                    rot: [Math.PI / 2, 0, 0],
                });
                ticks.box(0.03, 0.2, 0.02, P.iron, x, 1.84, -0.18);
            }
        },
        [33.2, -1.62],
    ),
    own([35.4, 1.5], {
        draw({ inked }) {
            inked.box(3.4, 0.5, 0.7, P.wood, 0, 0, 0);
            inked.box(3.5, 0.06, 0.8, '#e0b184', 0, 0.5, 0);
            for (const [i, c] of [
                C.red,
                C.leaf,
                C.sun,
                C.clay,
                C.leafDark,
            ].entries())
                inked.blob(0.11, c, -1.1 + i * 0.3, 0.66, 0.05 * (i % 2), {
                    facets: 1,
                });
            inked.box(0.6, 0.18, 0.4, '#d9a066', 1, 0.56, 0);
        },
        boxes: [[-1.75, 1.75, -0.4, 0.4, 0.6]],
    }),
    drawn(
        ({ inked }) =>
            inked.box(0.62, 0.72, 0.04, P.woodDark, 0, LIST.y - 0.36, 0),
        [LIST.x, LIST.z],
    ),
];

const trunk = (
    x: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    top?: string,
): Placed =>
    own([x, z], {
        draw({ inked, ticks }) {
            inked.box(w, h, d, color, 0, 0, 0);
            for (const s of [-0.3, 0.3])
                inked.box(0.07, h + 0.02, d + 0.03, P.woodDark, s * w, 0, 0);
            inked.box(0.14, 0.09, 0.04, P.gold, 0, h * 0.6, d / 2 + 0.01);
            ticks.box(w * 0.9, 0.012, 0.01, C.ink, 0, h * 0.7, d / 2 + 0.006);
            if (!top) return;
            inked.box(w * 0.7, 0.28, d * 0.7, top, 0.05, h, 0, {
                rot: [0, 0.15, 0],
            });
            inked.box(0.2, 0.05, 0.05, P.woodDark, 0.05, h + 0.28, 0);
        },
        boxes: [[-w / 2, w / 2, -d / 2, d / 2, h]],
    });
const fifth: readonly Placed[] = [
    trunk(41.2, -1.55, 1.2, 0.6, 0.8, C.teal, C.sun),
    trunk(42.9, -1.6, 1.3, 0.8, 0.75, P.wood, C.red),
    trunk(48.5, -1.55, 1.5, 0.7, 0.9, '#6f74c9', C.leaf),
    trunk(42, 1.55, 1.5, 0.45, 0.7, C.leafDark),
    trunk(44.6, 1.6, 1.1, 0.45, 0.7, C.clay),
    trunk(48.8, 1.5, 1.4, 0.5, 0.8, C.teal),
    // The old locker, without its door: that opens
    own([LOCKER.x, LOCKER.z], {
        draw({ inked }) {
            inked.box(1.3, 0.12, 0.6, P.iron, 0, 0, 0);
            for (const s of [-1, 1])
                inked.box(0.07, 2, 0.6, '#5f8a8f', s * 0.62, 0.1, 0);
            inked.box(1.3, 0.08, 0.62, '#5f8a8f', 0, 2.05, 0);
            inked.box(1.2, 1.95, 0.05, '#3c5a60', 0, 0.1, -0.26);
        },
        boxes: [[-0.68, 0.68, -0.32, 0.32, 2.1]],
    }),
];

/** In front of all. You only see its back from the first door. */
const engine: Placed = drawn(
    ({ inked, ticks, glow }) => {
        inked.box(8.6, 0.5, 3, P.iron, -0.4, -0.75, 0);
        inked.box(2.6, 2.3, 3.2, P.green, 2.5, -0.25, 0);
        inked.box(3, 0.16, 3.6, P.wine, 2.5, 2.05, 0);
        inked.box(2.7, 0.1, 3.3, P.gold, 2.5, 0.75, 0);
        glow.box(0.9, 0.7, 0.04, C.glassLit, 2.5, 1.05, 1.61);
        inked.cyl(1.05, 1.05, 5, P.wine, -1.3, -1.9, 0, {
            rot: [0, 0, Math.PI / 2],
            sides: 22,
        });
        for (const x of [-3.3, -1.4, 0.5])
            inked.cyl(1.1, 1.1, 0.14, P.gold, x, 0.53, 0, {
                rot: [0, 0, Math.PI / 2],
                sides: 22,
            });
        inked.cyl(0.42, 0.28, 1, P.iron, -3, 1.55, 0);
        inked.cyl(0.35, 0.35, 0.4, P.gold, -1, 1.6, 0);
        for (const x of [-3, -1.3, 0.4]) {
            inked.cyl(0.62, 0.62, 0.14, P.iron, x, -0.7, 1.6, {
                rot: [Math.PI / 2, 0, 0],
                sides: 20,
            });
            inked.cyl(0.16, 0.16, 0.1, P.gold, x, -0.68, 1.7, {
                rot: [Math.PI / 2, 0, 0],
                sides: 10,
            });
        }
        ticks.box(3.6, 0.1, 0.04, P.steel, -1.3, -0.65, 1.79);
    },
    [-4.3, 0],
);

const cords: Placed = drawn(({ inked }) => {
    for (const { x, y, z } of CORDS) {
        inked.box(0.3, 0.05, 0.14, P.gold, x, 2.1, z);
        inked.cyl(0.014, 0.014, 0.5, C.red, x, y - 0.06, z, { sides: 6 });
        inked.add(new TorusGeometry(0.07, 0.022, 6, 14), C.red, {
            pos: [x, y - 0.12, z],
        });
    }
});

const GROUPS: readonly Group[] = [
    {
        key: 'always',
        list: [
            ...floors,
            ...CARS.map(north),
            ...CARS.map(south),
            end(0),
            end(50),
            ...first,
            ...second,
            ...third,
            ...fourth,
            ...fifth,
            cords,
            engine,
        ],
    },
    ...[1, 2, 3, 4].map((n) => ({
        key: `door${n}`,
        list: [between(n * LONG)],
    })),
];

/** The train for a chapter, with what only this chapter puts there. */
export function trainMap({
    add = [],
    ...more
}: Partial<Omit<StreetMap, 'place' | 'groups'>> & {
    add?: readonly Placed[];
} = {}): StreetMap {
    const groups = add.length
        ? GROUPS.map((group) =>
              group.key === 'always'
                  ? { ...group, list: [...group.list, ...add] }
                  : group,
          )
        : GROUPS;
    return {
        place: toPlace(
            groups.flatMap(({ list }) => list),
            BEGIN,
        ),
        groups,
        rooms: [],
        roofs: [],
        toys: [],
        // Shared code cannot draw none of these, so one of each lies out of sight.
        puddles: [[0, -200, 0.1]],
        sheets: [],
        crates: [],
        lamps: [],
        shines: [{ x: 0, z: -200, w: 0.1, color: '#ffcf7a' }],
        middle: 0,
        mood: AFTERNOON,
        dry: true,
        ...more,
    };
}
export { solid };

/** A round bar between two heights, for models that move. */
export const bar = (
    b: Batch,
    r: number,
    h: number,
    color: string,
    x: number,
    y: number,
    z: number,
) =>
    b.add(new CylinderGeometry(r, r, h, 10) as BufferGeometry, color, {
        pos: [x, y + h / 2, z],
    });
export { make };
