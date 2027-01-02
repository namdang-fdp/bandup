/*
 * The roof of the radio tower, in metres: round, with the mast in the middle. Nothing of it stands
 * still, so the chapter draws it: the roof breaks in the second round. Only the town far below is
 * always there. The camera looks north.
 */
import { CylinderGeometry, TorusGeometry } from 'three';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import type { StreetMap } from '../../../street/chapter';
import { drawn, own, round } from '../../../street/data/parts';
import { ball, INK, make, WHITE } from '../../../street/engine/models';
import { CREAM, STONE } from './pieces';

/** As far as you can walk from the middle. */
export const ROOF = 14;
export const MAST = 0.95;
/** How high the town lies below. */
const DOWN = -26;
const TILE = '#b79cc9';
const TILE_DARK = '#9d82b5';

const RING = 96;
const rim: readonly Placed[] = Array.from({ length: RING }, (_, i) => {
    const a = (i / RING) * Math.PI * 2;
    return round(Math.sin(a) * 15, Math.cos(a) * 15, 0.8);
});

const town = drawn(({ inked, glow, random }) => {
    inked.cyl(17, 46, 10, '#3f5a6b', 0, DOWN - 10, 0, { sides: 30 });
    inked.cyl(120, 120, 1, '#31485c', 0, DOWN - 11, 0, { sides: 30 });
    // What carries the roof. Inside it is dark.
    inked.cyl(13.6, 11, 24, '#7c2f5e', 0, DOWN, 0, { sides: 40 });
    inked.cyl(13.7, 13.7, 0.1, '#241638', 0, -2, 0, { sides: 40 });
    for (let i = 0; i < 46; i++) {
        const a = i * 2.4;
        const r = 24 + (i % 9) * 4.4;
        const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
        const y = DOWN - 9 + Math.max(0, 8 - (r - 20) * 0.35);
        const [w, h] = [random(2, 3.4), random(1.6, 3)];
        inked.box(w, h, 2.4, i % 3 ? '#5b4a7e' : '#6c4470', x, y, z);
        inked.cyl(0.1, w * 0.72, 1.2, '#8a4560', x, y + h, z, {
            sides: 4,
            rot: [0, Math.PI / 4, 0],
        });
        glow.box(0.5, 0.6, 0.06, C.sun, x - 0.5, y + 0.7, z + 1.22);
        glow.box(0.5, 0.6, 0.06, C.sun, x + 0.5, y + 0.7, z + 1.22);
    }
});

export const START = { x: 0, z: 9, face: Math.PI, yaw: 0 };
export const towerMap = (more: Partial<StreetMap>): StreetMap => {
    const list: readonly Placed[] = [
        own([0, 0], { draw: () => {}, floors: [[-16, 16, -16, 16, 0]] }),
        ...rim,
        round(0, 0, MAST),
        town,
    ];
    return {
        place: toPlace(list, START),
        groups: [{ key: 'always', list }],
        rooms: [],
        roofs: [],
        toys: [],
        puddles: [[-60, -60, 0.5]],
        sheets: [],
        crates: [],
        lamps: [{ x: 0, z: -15.4, pole: true }],
        shines: [{ x: -60, z: -60, w: 1, color: '#ffcf7a' }],
        middle: 0,
        dry: true,
        ...more,
    };
};

/* Drawn by the chapter */

type Made = Parameters<Parameters<typeof make>[0]>[0];
const fence = (b: Made) => {
    b.add(new TorusGeometry(14.75, 0.16, 8, 72), CREAM, {
        pos: [0, 0.75, 0],
        rot: [Math.PI / 2, 0, 0],
    });
    for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        b.cyl(
            0.1,
            0.13,
            0.75,
            i % 3 ? '#8a5a8f' : C.butter,
            Math.sin(a) * 14.75,
            0,
            Math.cos(a) * 14.75,
            { sides: 8 },
        );
    }
};
export const buildRoof = () =>
    make((b) => {
        b.cyl(15, 15, 0.5, TILE, 0, -0.5, 0, { sides: 64 });
        // Rings and spokes between the stones
        for (const r of [3.4, 7, 10.6])
            b.add(new TorusGeometry(r, 0.035, 4, 64), TILE_DARK, {
                pos: [0, 0, 0],
                rot: [Math.PI / 2, 0, 0],
            });
        for (let i = 0; i < 20; i++) {
            const a = (i / 20) * Math.PI * 2;
            const from = i % 2 ? 7 : 3.4;
            const mid = (from + 14.6) / 2;
            b.box(
                0.05,
                0.02,
                14.6 - from,
                TILE_DARK,
                Math.sin(a) * mid,
                -0.005,
                Math.cos(a) * mid,
                { rot: [0, a, 0] },
            );
        }
        fence(b);
    });
/** What is left when the floor breaks: the rim, and the stones around the mast. */
export const buildBroken = () =>
    make((b) => {
        fence(b);
        for (let i = 0; i < 40; i++) {
            const a = (i / 40) * Math.PI * 2;
            const deep = 0.7 + ((i * 7) % 5) * 0.32;
            b.box(
                2.3,
                0.5,
                deep,
                i % 2 ? TILE : TILE_DARK,
                Math.sin(a) * (14.9 - deep / 2),
                -0.5,
                Math.cos(a) * (14.9 - deep / 2),
                { rot: [0, a, 0] },
            );
        }
        b.cyl(1.1, 0.5, 1.6, TILE, 0, -1.6, 0, { sides: 9 });
    });
/** One slab that floats, its top at 0. */
export const buildSlab = (w: number, d: number, color = CREAM) =>
    make((b) => {
        b.box(w, 0.26, d, color, 0, -0.26, 0);
        b.cyl(w * 0.42, 0.12, 0.8, TILE_DARK, 0, -1.06, 0, { sides: 6 });
        b.box(w - 0.3, 0.012, 0.06, TILE, 0, 0, d / 2 - 0.2);
        b.box(w - 0.3, 0.012, 0.06, TILE, 0, 0, 0.2 - d / 2);
    });

/** Where the five strips of the report hang, from the top. */
export const SLOT = { y: 2.72, step: 0.5, z: 1.02 } as const;
export const CLOCK = { y: 3.85, z: 0.86, r: 0.62 } as const;
export const RINGS = [5.3, 6.7, 8.1, 9.5] as const;
export const buildMast = () =>
    make((b) => {
        b.cyl(1.15, 1.3, 0.22, STONE, 0, 0, 0, { sides: 12 });
        const H = 10.6;
        for (const [sx, sz] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
        ])
            b.tube(
                [
                    [sx * 0.72, 0.2, sz * 0.72],
                    [sx * 0.42, H / 2, sz * 0.42],
                    [sx * 0.16, H, sz * 0.16],
                ],
                0.07,
                C.pink,
            );
        for (let i = 0; i < 9; i++) {
            const y = 0.9 + i * 1.08;
            const w = 1.44 - y * 0.108;
            b.box(w, 0.07, 0.07, CREAM, 0, y, w / 2);
            b.box(w, 0.07, 0.07, CREAM, 0, y, -w / 2);
            b.box(0.07, 0.07, w, CREAM, w / 2, y, 0);
            b.box(0.07, 0.07, w, CREAM, -w / 2, y, 0);
        }
        b.cyl(0.03, 0.07, 1.4, C.steel, 0, H, 0, { sides: 6 });
        // The board for the report
        b.box(2.5, 2.7, 0.1, '#6b3f5c', 0, 0.3, 0.92);
        b.box(2.66, 0.12, 0.2, C.wood, 0, 3, 0.92);
        // Four loudspeakers under the lowest ring
        for (const turn of [0.8, 2.3, 3.9, 5.5])
            b.cyl(
                0.36,
                0.1,
                0.5,
                C.teal,
                Math.sin(turn) * 0.72,
                4.55,
                Math.cos(turn) * 0.72,
                { rot: [Math.PI / 2, 0, -turn] },
            );
    });
/** One ring of bulbs around the mast. */
export const buildRing = (on: boolean) =>
    make((b) => {
        b.add(new TorusGeometry(1.25, 0.07, 6, 30), on ? C.butter : '#57406f', {
            rot: [Math.PI / 2, 0, 0],
        });
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            b.add(ball(on ? 0.2 : 0.16, 10), on ? '#ffe27a' : '#7d6a94', {
                pos: [Math.sin(a) * 1.25, 0.14, Math.cos(a) * 1.25],
            });
        }
    });
export const buildFace = () =>
    make((b) => {
        b.cyl(CLOCK.r + 0.1, CLOCK.r + 0.1, 0.16, C.butter, 0, -0.08, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 28,
        });
        b.cyl(CLOCK.r, CLOCK.r, 0.02, WHITE, 0, 0, 0.08, {
            rot: [Math.PI / 2, 0, 0],
            sides: 28,
        });
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            b.box(
                0.04,
                i % 3 ? 0.07 : 0.13,
                0.02,
                INK,
                Math.sin(a) * 0.5,
                Math.cos(a) * 0.5 - 0.04,
                0.1,
                { rot: [0, 0, -a] },
            );
        }
    });
/** Two huge sheets fall down: one of them answers. */
export const buildAnswer = (w: number, d: number, color: string) =>
    make((b) => {
        b.box(w, 0.05, d, color, 0, 0, 0);
        for (let i = 0; i < 5; i++)
            b.box(
                w * (i === 4 ? 0.45 : 0.78),
                0.01,
                0.11,
                '#8f7aa8',
                i === 4 ? -w * 0.16 : 0,
                0.05,
                -d * 0.3 + i * d * 0.15,
            );
    });
export const buildStrip = (color = '#fffaf0') =>
    make((b) => {
        b.box(2.2, 0.4, 0.03, color, 0, -0.2, 0);
        for (const y of [0.05, -0.08])
            b.box(
                y > 0 ? 1.8 : 1.3,
                0.045,
                0.01,
                INK,
                y > 0 ? 0 : -0.25,
                y,
                0.02,
            );
    });
/** Cut from a box, with a bit of tape. */
export const buildShield = () =>
    make((b) => {
        b.box(0.46, 0.56, 0.05, '#c99a62', 0, -0.28, 0);
        b.box(0.46, 0.07, 0.06, '#e6c48f', 0, -0.04, 0);
        b.box(0.05, 0.5, 0.055, '#a97a48', 0.14, -0.25, 0);
    });
/** Somebody is wrapped up in paper. */
export const buildCone = () =>
    make((b) => {
        b.add(new CylinderGeometry(0.06, 0.62, 1.7, 14), '#fffaf0', {
            pos: [0, 0.85, 0],
        });
        for (let i = 0; i < 5; i++)
            b.add(new TorusGeometry(0.58 - i * 0.1, 0.02, 5, 22), '#b9a7cc', {
                pos: [0, 0.1 + i * 0.3, 0],
                rot: [Math.PI / 2 + 0.12, 0, 0],
            });
    });
/** Lies on the ground where a plane is going to fly, 1 metre long. */
export const buildStreak = () =>
    make((b) => b.box(1, 0.02, 1, '#ffcf5a', 0, 0, 0.5));
export const buildPiece = () =>
    make((b) => {
        b.box(0.34, 0.03, 0.26, '#fbc94b', 0, 0, 0);
        b.box(0.22, 0.01, 0.02, INK, 0, 0.03, 0.03);
        b.box(0.14, 0.01, 0.02, INK, -0.03, 0.03, -0.04);
    });
