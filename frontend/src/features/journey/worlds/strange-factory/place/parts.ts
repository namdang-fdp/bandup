/** What the factory is built of. Fronts look south, to the camera. */
import { CircleGeometry, CylinderGeometry, TorusGeometry } from 'three';
import type { Box } from '@/features/town/engine/walk';
import type { World } from '@/features/town/engine/world';
import type { Placed } from '@/features/town/kit';
import { toPlace } from '@/features/town/kit/assemble';
import { C } from '@/features/town/kit/draw';
import type { MoodLight } from '@/features/town/engine/sky';
import type { Group, StreetMap } from '../../../street/chapter';
import { drawn, ground, own } from '../../../street/data/parts';
import type { Area, Spot } from '../../../street/logic/spot';

export const WALL = '#a98aa8';
export const BRICKS = '#a9607a';
export const IRON = '#5b5378';
export const TEAL = '#2f7f86';
export const GOLD = '#f0b93f';
export const PIPE = '#d98a4a';
export const TIN = '#dcd8e6';
const CARD = '#d9a066';
const LAMP = '#ffd98a';

const mid = ([x0, x1, z0, z1]: Area) => [(x0 + x1) / 2, (z0 + z1) / 2] as const;
const size = ([x0, x1, z0, z1]: Area) => [x1 - x0, z1 - z0] as const;
const filled = (area: Area, h: number): Box => {
    const [w, d] = size(area);
    return [-w / 2, w / 2, -d / 2, d / 2, h];
};

/** A floor of large plates, with their joints. */
export const plates = (area: Area, color = '#9a88b4', line = '#7d6c9c') => [
    ground(...area, { color }),
    drawn(
        ({ ticks }) => {
            const [x0, x1, z0, z1] = area;
            for (let x = x0 + 2; x < x1 - 0.2; x += 2)
                ticks.box(0.03, 0.004, z1 - z0, line, x, 0.004, (z0 + z1) / 2);
            for (let z = z0 + 2; z < z1 - 0.2; z += 2)
                ticks.box(x1 - x0, 0.004, 0.03, line, (x0 + x1) / 2, 0.004, z);
        },
        [0, 0],
        Math.round(area[0] + area[2] * 3),
    ),
];
/** Yellow and black, along x or z: look where you walk. */
export const hazard = (area: Area) =>
    drawn(({ ticks }) => {
        const [x0, x1, z0, z1] = area;
        const along = x1 - x0 > z1 - z0;
        const long = along ? x1 - x0 : z1 - z0;
        const n = Math.round(long / 0.3);
        for (let i = 0; i < n; i++) {
            const at = (i + 0.5) * (long / n);
            ticks.box(
                along ? long / n : x1 - x0,
                0.005,
                along ? z1 - z0 : long / n,
                i % 2 ? '#3a2d4e' : C.sun,
                along ? x0 + at : (x0 + x1) / 2,
                0.007,
                along ? (z0 + z1) / 2 : z0 + at,
            );
        }
    });
export const night = ground(-60, 130, -80, 70, {
    h: -0.03,
    walkable: false,
    color: '#2a2050',
});

type Wall = { h?: number; color?: string; windows?: readonly number[] };
/** A wall along x. `windows` are places in metres, and light comes out of them. */
export const wallAlong = (
    x0: number,
    x1: number,
    z: number,
    { h = 3, color = WALL, windows = [] }: Wall = {},
): Placed =>
    own(
        [(x0 + x1) / 2, z],
        {
            draw({ inked, glow, ticks, random }) {
                const w = x1 - x0;
                inked.box(w, h, 0.24, color, 0, 0, 0);
                inked.box(w + 0.04, 0.5, 0.32, BRICKS, 0, 0, 0);
                inked.box(w + 0.06, 0.14, 0.34, IRON, 0, h, 0);
                for (let i = 0; i < w * 1.3; i++)
                    ticks.box(
                        random(0.18, 0.34),
                        0.022,
                        0.01,
                        '#7d5f86',
                        random(-0.47, 0.45) * w,
                        random(0.7, h - 0.2),
                        0.13,
                    );
                for (const at of windows) {
                    const x = at - (x0 + x1) / 2;
                    inked.box(1.3, 1.3, 0.1, IRON, x, 1.15, 0.1);
                    glow.box(1.12, 1.12, 0.06, C.glassLit, x, 1.24, 0.14);
                    for (const dx of [-0.19, 0.19])
                        inked.box(0.05, 1.12, 0.05, IRON, x + dx, 1.24, 0.17);
                    inked.box(1.12, 0.05, 0.05, IRON, x, 1.78, 0.17);
                }
            },
            boxes: [filled([x0, x1, z - 0.12, z + 0.12], h)],
        },
        Math.round(x0 * 7 + z),
    );
export const wallAcross = (
    x: number,
    z0: number,
    z1: number,
    { h = 3, color = WALL }: Wall = {},
): Placed =>
    own([x, (z0 + z1) / 2], {
        draw({ inked }) {
            const d = z1 - z0;
            inked.box(0.24, h, d, color, 0, 0, 0);
            inked.box(0.32, 0.5, d + 0.04, BRICKS, 0, 0, 0);
            inked.box(0.34, 0.14, d + 0.06, IRON, 0, h, 0);
        },
        boxes: [filled([x - 0.12, x + 0.12, z0, z1], h)],
    });
/** Low, so you look over it. */
export const kerb = (x0: number, x1: number, z: number, h = 0.5) =>
    own([(x0 + x1) / 2, z], {
        draw({ inked }) {
            const w = x1 - x0;
            inked.box(w, h, 0.22, BRICKS, 0, 0, 0);
            inked.box(w + 0.06, 0.1, 0.32, TIN, 0, h, 0);
        },
        boxes: [filled([x0, x1, z - 0.11, z + 0.11], h)],
    });
export const kerbAcross = (x: number, z0: number, z1: number, h = 0.5) =>
    own([x, (z0 + z1) / 2], {
        draw({ inked }) {
            const d = z1 - z0;
            inked.box(0.22, h, d, BRICKS, 0, 0, 0);
            inked.box(0.32, 0.1, d + 0.06, TIN, 0, h, 0);
        },
        boxes: [filled([x - 0.11, x + 0.11, z0, z1], h)],
    });

/** The frame of a conveyor belt with its end drums. What rolls on it is drawn in the scene. */
export const BELT = { y: 0.52, w: 0.95 };
export const beltFrame = (x0: number, x1: number, z: number): Placed =>
    own([(x0 + x1) / 2, z], {
        draw({ inked, ticks }) {
            const w = x1 - x0;
            for (const side of [-1, 1]) {
                inked.box(w, 0.16, 0.1, TEAL, 0, BELT.y - 0.13, side * 0.53);
                for (let x = -w / 2 + 0.5; x < w / 2; x += 1.9)
                    inked.box(0.12, BELT.y, 0.12, IRON, x, 0, side * 0.46);
                for (let x = -w / 2 + 0.3; x < w / 2; x += 0.5)
                    ticks.box(0.08, 0.06, 0.01, GOLD, x, 0.43, side * 0.585);
            }
            for (const side of [-1, 1])
                inked.cyl(
                    0.17,
                    0.17,
                    1.14,
                    GOLD,
                    (side * w) / 2,
                    0.38 - 0.57,
                    0,
                    {
                        rot: [Math.PI / 2, 0, 0],
                        sides: 14,
                    },
                );
        },
        boxes: [filled([x0 - 0.15, x1 + 0.15, z - 0.58, z + 0.58], 0.6)],
    });

/** A lamp on a chain. Nothing stands under it. */
export const hanging = (x: number, z: number, y = 2.9) =>
    drawn(
        ({ inked, glow }) => {
            inked.box(0.03, 1, 0.03, C.ink, 0, y, 0);
            inked.cyl(0.1, 0.36, 0.22, TEAL, 0, y - 0.16, 0, { sides: 16 });
            glow.cyl(0.24, 0.24, 0.05, LAMP, 0, y - 0.19, 0, { sides: 16 });
        },
        [x, z],
    );
/** Light on the floor, where a lamp shines. */
export const pool = (x: number, z: number, r = 1.8) =>
    drawn(({ pools }) => {
        pools.add(new CircleGeometry(1, 32), LAMP, {
            pos: [x, 0.012, z],
            rot: [-Math.PI / 2, 0, 0],
            scale: [r, r * 0.8, 1],
        });
    });

/** Wooden crates in a heap, high enough to hide behind. */
export const crates = (area: Area, h = 1.3): Placed =>
    own(mid(area), {
        draw({ inked }) {
            const [w, d] = size(area);
            const nx = Math.max(1, Math.round(w / 0.85));
            const nz = Math.max(1, Math.round(d / 0.85));
            const ny = Math.max(1, Math.round(h / 0.65));
            for (let i = 0; i < nx; i++)
                for (let k = 0; k < nz; k++)
                    for (let j = 0; j < ny; j++) {
                        const [cw, cd, ch] = [w / nx, d / nz, h / ny];
                        const x = (i + 0.5) * cw - w / 2;
                        const z = (k + 0.5) * cd - d / 2;
                        inked.box(
                            cw - 0.04,
                            ch - 0.03,
                            cd - 0.04,
                            (i + j + k) % 2 ? CARD : '#c98d55',
                            x,
                            j * ch,
                            z,
                        );
                        inked.box(
                            cw,
                            0.07,
                            cd,
                            '#8a5a3c',
                            x,
                            j * ch + ch * 0.4,
                            z,
                        );
                    }
        },
        boxes: [filled(area, h)],
    });

/** Steel shelves full of boxes, along z or x. */
export const rack = (area: Area, h = 2.3): Placed =>
    own(
        mid(area),
        {
            draw({ inked, random }) {
                const [w, d] = size(area);
                const along = w > d;
                const long = along ? w : d;
                const deep = along ? d : w;
                for (
                    let at = -long / 2;
                    at <= long / 2 + 0.01;
                    at += long / Math.max(1, Math.round(long / 2))
                )
                    for (const side of [-1, 1])
                        inked.box(
                            0.08,
                            h,
                            0.08,
                            TEAL,
                            along ? at : (side * (deep - 0.08)) / 2,
                            0,
                            along ? (side * (deep - 0.08)) / 2 : at,
                        );
                for (let row = 0; row < 3; row++) {
                    const y = 0.12 + row * (h / 3);
                    inked.box(w, 0.07, d, GOLD, 0, y, 0);
                    for (
                        let at = 0.45 - long / 2;
                        at < long / 2 - 0.3;
                        at += 0.72
                    ) {
                        if (random() < 0.14) continue;
                        const s = random(0.34, 0.56);
                        const [x, z] = along ? [at, 0] : [0, at];
                        inked.box(
                            along ? s : deep * 0.8,
                            random(0.28, h / 3 - 0.2),
                            along ? deep * 0.8 : s,
                            [CARD, '#c98d55', '#e0b27e', C.blush][
                                Math.floor(random(0, 4))
                            ],
                            x,
                            y + 0.07,
                            z,
                        );
                    }
                }
            },
            boxes: [filled(area, h)],
        },
        Math.round(area[0] * 5 + area[2]),
    );

/** Brass pipes along a wall. */
export const pipes = (
    x0: number,
    x1: number,
    z: number,
    y = 2.3,
    color = PIPE,
) =>
    drawn(({ inked }) => {
        for (const [dy, r] of [
            [0, 0.11],
            [0.32, 0.07],
        ]) {
            inked.add(new CylinderGeometry(r, r, x1 - x0, 12), color, {
                pos: [(x0 + x1) / 2, y + dy, z],
                rot: [0, 0, Math.PI / 2],
            });
            for (let x = x0 + 1; x < x1; x += 3)
                inked.cyl(r + 0.05, r + 0.05, 0.12, GOLD, x, y + dy - 0.06, z, {
                    rot: [0, 0, Math.PI / 2],
                    sides: 12,
                });
        }
    });

/** The wheel with teeth: on the ticket, on the gate, on the printing room. */
export function gear(
    { inked }: Pick<World, 'inked'>,
    x: number,
    y: number,
    z: number,
    r: number,
    color: string = GOLD,
) {
    inked.add(new TorusGeometry(r * 0.78, r * 0.13, 8, 28), color, {
        pos: [x, y, z],
    });
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        inked.box(
            r * 0.22,
            r * 0.24,
            r * 0.2,
            color,
            x + Math.sin(a) * r * 0.97,
            y + Math.cos(a) * r * 0.97 - r * 0.12,
            z,
            { rot: [0, 0, -a] },
        );
    }
    for (let i = 0; i < 3; i++)
        inked.box(r * 0.11, r * 1.5, r * 0.12, color, x, y - r * 0.75, z, {
            rot: [0, 0, (i * Math.PI) / 3],
        });
    inked.cyl(r * 0.24, r * 0.24, r * 0.26, IRON, x, y - r * 0.13, z, {
        rot: [Math.PI / 2, 0, 0],
    });
}

/** A clock without numbers, like the one over the yard. `time` is hours and minutes; without it the scene draws the hands. */
export const clock = (
    x: number,
    y: number,
    z: number,
    time?: readonly [hours: number, minutes: number],
    r = 0.7,
) =>
    drawn(({ inked, glow }) => {
        const flat = { rot: [Math.PI / 2, 0, 0], sides: 30 } as const;
        inked.cyl(r, r, 0.14, BRICKS, x, y - 0.07, z, flat);
        glow.cyl(
            r * 0.86,
            r * 0.86,
            0.06,
            '#fff1cf',
            x,
            y - 0.03,
            z + 0.08,
            flat,
        );
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            inked.box(
                0.045,
                0.09,
                0.02,
                C.ink,
                x + Math.sin(a) * r * 0.72,
                y + Math.cos(a) * r * 0.72 - 0.045,
                z + 0.12,
                { rot: [0, 0, -a] },
            );
        }
        const hand = (part: number, long: number, wide: number) => {
            const a = part * Math.PI * 2;
            inked.box(
                wide,
                long,
                0.03,
                C.ink,
                x + (Math.sin(a) * long) / 2,
                y + (Math.cos(a) * long) / 2 - long / 2,
                z + 0.14,
                { rot: [0, 0, -a] },
            );
        };
        if (!time) return;
        const [hours, minutes] = time;
        hand(((hours % 12) + minutes / 60) / 12, r * 0.45, 0.09);
        hand(minutes / 60, r * 0.66, 0.055);
    });

/* The light. Each is one object, as the street wants it. */

export const INSIDE: MoodLight = {
    sky: '#1f1740',
    ambient: '#c3a8e0',
    ambientPower: 0.72,
    sun: '#ffe2b0',
    sunPower: 0.36,
    sunAt: [5, 16, 11],
    lamp: 1,
    stars: 0,
    paint: '#cfc0e4',
};
export const DIM: MoodLight = {
    ...INSIDE,
    sky: '#160f30',
    ambient: '#a08fd6',
    ambientPower: 0.6,
    sun: '#ff9f86',
    sunPower: 0.22,
    lamp: 0.6,
    paint: '#9a84bc',
};
export const MORNING: MoodLight = {
    ...INSIDE,
    sky: '#ffc59a',
    ambient: '#ffe3cc',
    ambientPower: 0.84,
    sun: '#ffd58a',
    sunPower: 0.66,
    sunAt: [12, 9, 9],
    lamp: 0.4,
    paint: '#fff0dc',
};

const FAR = 400;
/** A whole place out of its pieces: indoors, dry, and nobody lives there but your own people. */
export const placeOf = (
    groups: readonly Group[],
    start: Spot & { face: number },
    more: Partial<StreetMap> = {},
): StreetMap => ({
    place: toPlace(
        groups.flatMap(({ list }) => list),
        { ...start, yaw: 0 },
    ),
    groups,
    rooms: [],
    roofs: [],
    toys: [],
    // `Wet` of the street cannot draw a place without any: these lie where nobody gets to.
    puddles: [[FAR, FAR, 0.1]],
    sheets: [],
    crates: [],
    lamps: [{ x: FAR, z: FAR }],
    shines: [],
    middle: 0,
    dry: true,
    mood: INSIDE,
    ...more,
});
