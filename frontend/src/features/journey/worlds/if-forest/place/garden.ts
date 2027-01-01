/** The garden of Mrs. Bay: a yard, a bamboo gate, a pond, hives, and a goose who counts his steps. */
import { ConeGeometry, TorusGeometry } from 'three';
import type { World } from '@/features/town/engine/world';
import type { Placed } from '@/features/town/kit';
import type { Group } from '../../../street/chapter';
import { drawn, own } from '../../../street/data/parts';
import type { Area } from '../../../street/logic/spot';
import { edgeOf, floorOf, grow } from './land';
import { boulder, lawn, patch, post, river, trail, WOOD_DARK } from './parts';
import { leafy } from './plants';
import {
    BACK_GATE,
    COTTAGE,
    FLOWERS,
    GARDEN,
    GATEWAY,
    HIVE_ROW,
    ISLET,
    POND,
    ROOF_LAMP,
    YARD,
} from './spots';

const BAMBOO = ['#b9c46a', '#a5b35a', '#c9cf7c'];
/** Bamboo, as high as you like, along `x` or along `z`. */
const bamboo = (x0: number, x1: number, z0: number, z1: number, h: number) =>
    drawn(
        ({ inked, random }) => {
            const long = Math.hypot(x1 - x0, z1 - z0);
            const n = Math.round(long / 0.34);
            for (let i = 0; i <= n; i++)
                inked.cyl(
                    0.06,
                    0.065,
                    h * random(0.9, 1.08),
                    BAMBOO[i % 3],
                    ((x1 - x0) * i) / n,
                    0,
                    ((z1 - z0) * i) / n,
                    { sides: 6 },
                );
            for (const y of [h * 0.3, h * 0.75])
                inked.box(
                    long,
                    0.06,
                    0.16,
                    '#8f9a48',
                    (x1 - x0) / 2,
                    y,
                    (z1 - z0) / 2,
                    { rot: [0, -Math.atan2(z1 - z0, x1 - x0), 0] },
                );
        },
        [x0, z0],
        Math.round(x0 + z0),
    );

function drawCottage({ inked, glow, ticks }: World) {
    inked.box(7, 0.2, 4.6, WOOD_DARK, 0, 0, 0.1);
    inked.box(6, 2, 3.4, '#e9cf9c', 0, 0.2, -0.4);
    for (let x = -2.9; x < 3; x += 0.42)
        ticks.box(0.02, 1.9, 0.01, '#b99a62', x, 0.25, 1.31);
    inked.box(1, 1.55, 0.1, '#7d5a3c', -1.2, 0.2, 1.33);
    inked.box(1.1, 0.9, 0.08, WOOD_DARK, 0.9, 0.8, 1.32);
    glow.box(0.92, 0.72, 0.06, '#ffe3a0', 0.9, 0.89, 1.35);
    // A roof of leaves
    for (const side of [-1, 1])
        for (let i = 0; i < 7; i++)
            inked.box(
                7.6,
                0.15,
                0.6,
                i % 2 ? '#c9a05a' : '#b98d4a',
                0,
                3.5 - i * 0.21,
                -0.4 + side * (0.2 + i * 0.42),
                { rot: [side * 0.48, 0, 0] },
            );
    for (const x of [-3.1, 3.1])
        inked.cyl(0.08, 0.08, 2.1, WOOD_DARK, x, 0.1, 2.1);
}
/** A box for bees with a small roof. */
function drawHive({ inked, glow }: World) {
    const colors = ['#f0c04f', '#8fc4d8', '#e79ab4', '#a8c96a'];
    const n = 4;
    for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) * (HIVE_ROW.x1 - HIVE_ROW.x0)) / n;
        for (const side of [-1, 1])
            inked.box(0.1, 0.36, 0.5, WOOD_DARK, x + side * 0.42, 0, 0);
        inked.box(1.1, 0.5, 0.8, colors[i], x, 0.34, 0);
        inked.box(1.1, 0.34, 0.8, colors[(i + 1) % n], x, 0.84, 0);
        inked.box(1.3, 0.1, 1, '#fbe9cf', x, 1.18, 0);
        inked.box(0.44, 0.07, 0.05, '#3a2430', x, 0.44, 0.41);
        glow.blob(0.05, '#fbd452', x + 0.3, 0.62, 0.44, { facets: 1 });
    }
}
const cabbages = ([x0, x1, z0, z1]: Area): Placed =>
    own([(x0 + x1) / 2, (z0 + z1) / 2], {
        draw({ inked, random }) {
            const [w, d] = [x1 - x0, z1 - z0];
            inked.box(w, 0.14, d, '#8f684e', 0, 0, 0);
            for (let x = 0.4 - w / 2; x < w / 2; x += 0.62)
                for (let z = 0.35 - d / 2; z < d / 2; z += 0.6) {
                    inked.blob(0.22, '#a4cf7a', x, 0.24, z, { facets: 1 });
                    inked.blob(
                        0.12,
                        random() < 0.5 ? '#d3e8a4' : '#c98bd0',
                        x,
                        0.38,
                        z,
                        { facets: 1 },
                    );
                }
        },
        boxes: [
            [(x0 - x1) / 2, (x1 - x0) / 2, (z0 - z1) / 2, (z1 - z0) / 2, 0.5],
        ],
    });

/** Large enough to hide in, with room in the middle. */
const flowers = ({ x, z }: { x: number; z: number }, color: string): Placed =>
    drawn(
        ({ inked }) => {
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2;
                // Lower in front, so you see who is in there
                const r = Math.cos(a) > 0.3 ? 0.3 : 0.5;
                const [px, pz] = [Math.sin(a) * 1.05, Math.cos(a) * 1.05];
                inked.blob(r, i % 2 ? '#5f9e6e' : '#4b8a5f', px, r * 0.6, pz, {
                    facets: 2,
                });
                for (const [dx, dy] of [
                    [0.1, 0.1],
                    [-0.16, 0],
                ])
                    inked.blob(0.13, color, px + dx, r * 1.4 + dy, pz + 0.12, {
                        facets: 1,
                    });
            }
        },
        [x, z],
    );

const AREAS: readonly Area[] = [YARD, GATEWAY, GARDEN];
const [gx0, gx1, gz0, gz1] = GARDEN;
const list: Placed[] = [
    ...floorOf([-26, 74, -80, 4], [POND]),
    ...lawn(YARD),
    ...lawn(GATEWAY),
    // The garden is cut around its pond
    ...lawn([gx0, gx1, gz0, POND[2]], '#9cc07a'),
    ...lawn([gx0, gx1, POND[3], gz1], '#9cc07a'),
    ...lawn([gx0, POND[0], POND[2], POND[3]], '#9cc07a'),
    ...lawn([POND[1], gx1, POND[2], POND[3]], '#9cc07a'),
    ...river(POND),
    own([ISLET.x, ISLET.z], {
        draw({ inked }) {
            inked.cyl(1.35, 1.6, 0.6, '#8d7460', 0, -0.66, 0, { sides: 16 });
            inked.cyl(1.35, 1.4, 0.1, '#9cc07a', 0, -0.1, 0, { sides: 16 });
            inked.blob(0.3, '#5f9e6e', -0.85, 0.1, -0.6, { facets: 1 });
        },
        // You are over all of the pond when you have wings; without them the water is shut.
        floors: [[-6.1, 6.1, -3.5, 3.7, 0]],
    }),
    // Water lilies
    drawn(({ inked }) => {
        for (const [x, z, f] of [
            [19.6, -35.4, 1],
            [20.6, -39.4, 0],
            [27.8, -39.6, 1],
            [28.4, -35.6, 0],
            [22, -40.1, 0],
        ]) {
            inked.cyl(0.42, 0.42, 0.04, '#5f9e6e', x, -0.32, z, { sides: 12 });
            if (f) inked.blob(0.16, '#f2a3c0', x, -0.18, z, { facets: 1 });
        }
    }),
    patch(24, -20.6, 7.4, 3.2),
    trail([
        [24, -22.4],
        [24, -26],
        [24, -29],
    ]),
    // Where he marches
    trail(
        [
            [14.6, -32.4],
            [33.4, -32.4],
        ],
        1.3,
    ),
    trail(
        [
            [14.6, -42.3],
            [33.4, -42.3],
        ],
        1.3,
    ),
    trail(
        [
            [15, -31.9],
            [15, -42.8],
        ],
        1.3,
    ),
    trail(
        [
            [32.8, -31.9],
            [32.8, -42.8],
        ],
        1.3,
    ),
    trail([
        [24, -42.4],
        [24, -47.8],
    ]),
    own([COTTAGE.x, COTTAGE.z], {
        draw: drawCottage,
        boxes: [[-3.5, 3.5, -2.4, 2.3, 3.4]],
    }),
    own([HIVE_ROW.x0, HIVE_ROW.z], {
        draw: drawHive,
        boxes: [[-0.1, HIVE_ROW.x1 - HIVE_ROW.x0 + 0.1, -0.5, 0.5, 1.3]],
    }),
    flowers(FLOWERS.lantern, '#f0a93f'),
    flowers(FLOWERS.rope, '#d6578c'),
    flowers(FLOWERS.honey, '#a873c9'),
    cabbages([8, 12, -31.4, -28]),
    cabbages([35, 40.6, -33.4, -30]),
    // A hook for the lantern
    drawn(
        ({ inked }) => {
            inked.box(0.05, 0.05, 0.9, '#3a2430', 0, 0.62, -0.5);
        },
        [ROOF_LAMP.x, ROOF_LAMP.z],
    ),
    // His house
    own([29.4, -45.6], {
        draw({ inked }) {
            inked.box(1.7, 0.9, 1.3, '#d9a066', 0, 0, 0);
            for (const side of [-1, 1])
                inked.box(1.2, 0.1, 1.6, '#4f6ea3', side * 0.45, 1.1, 0, {
                    rot: [0, 0, side * -0.7],
                });
            inked.cyl(0.34, 0.34, 0.06, '#3a2430', 0, 0.36, 0.64, {
                rot: [Math.PI / 2, 0, 0],
            });
            inked.cyl(0.02, 0.02, 0.9, '#3a2430', 0.9, 1.1, 0.4, { sides: 5 });
            inked.box(0.42, 0.24, 0.02, '#d9534f', 1.1, 1.74, 0.4);
        },
        boxes: [[-0.85, 0.85, -0.65, 0.65, 1.3]],
    }),
    // A table with a cloth, and two stools
    own([24, -19.2], {
        draw({ inked }) {
            inked.box(2.6, 0.09, 1, '#d9a066', 0, 0.6, 0);
            for (const x of [-1.15, 1.15])
                for (const z of [-0.38, 0.38])
                    inked.cyl(0.05, 0.05, 0.6, WOOD_DARK, x, 0, z, {
                        sides: 6,
                    });
            inked.box(2, 0.02, 0.8, '#fff4e6', 0, 0.69, 0);
        },
        boxes: [[-1.3, 1.3, -0.5, 0.5, 0.7]],
    }),
    post(16, -24),
    post(31.8, -24),
    boulder(15.4, -18.4, 0.6, 3),
    boulder(32.4, -18.6, 0.5, 4),
    bamboo(gx0 - 0.2, gx0 - 0.2, gz1, gz0, 1.2),
    bamboo(gx1 + 0.2, gx1 + 0.2, gz1, gz0, 1.2),
    bamboo(gx0, 22.8, gz0 - 0.2, gz0 - 0.2, 1.5),
    bamboo(25.2, gx1, gz0 - 0.2, gz0 - 0.2, 1.5),
    bamboo(gx0, 22.7, -25.8, -25.8, 0.85),
    bamboo(25.3, gx1, -25.8, -25.8, 0.85),
    ...edgeOf(AREAS),
    ...grow(AREAS, [-8, 58, -62, -6], {
        seed: 31,
        flowers: '#f0a93f',
        bare: [[22, 26, -53, -48]],
    }),
];

/** The frame over a gate of bamboo. */
const frame = (x: number, z: number): Placed =>
    own([x, z], {
        draw({ inked }) {
            for (const side of [-1, 1])
                inked.cyl(0.11, 0.12, 2.3, '#a5b35a', side * 1.15, 0, 0);
            for (let i = 0; i < 5; i++)
                inked.box(
                    3 - i * 0.16,
                    0.12,
                    0.34,
                    '#c9a05a',
                    0,
                    2.3,
                    i * 0.2 - 0.4,
                    {
                        rot: [0.3, 0, 0],
                    },
                );
            inked.add(new TorusGeometry(0.16, 0.05, 6, 14), '#d6578c', {
                pos: [0, 2.1, 0.1],
            });
            inked.add(new ConeGeometry(0.1, 0.2, 6), '#5f9e6e', {
                pos: [0.9, 2.5, 0.2],
            });
        },
        boxes: [
            [-1.26, -1.04, -0.1, 0.1, 2.3],
            [1.04, 1.26, -0.1, 0.1, 2.3],
            [-1.3, 1.3, -0.4, 0.5, 2.7, 1.9],
        ],
    });

export const gardenGroups: readonly Group[] = [
    { key: 'always', list },
    {
        key: 'front',
        list: [frame(24, -25.6)],
        flat: true,
        // It would stand between you and the camera.
        sinks: ({ z }) => z < -26.4 && z > -36,
    },
    { key: 'back', list: [frame(BACK_GATE.x, BACK_GATE.z - 0.3)] },
    {
        key: 'trees',
        list: [
            leafy({ x: 3.6, z: -34 }, 4.6, 3),
            leafy({ x: 44.8, z: -41 }, 4.6, 7),
        ],
    },
];
