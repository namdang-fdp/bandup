/** What the factory makes, as it should be and as it is since Monday. Everything stands on y 0. */
import {
    CircleGeometry,
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import type { Batch } from '@/features/town/engine/batch';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../street/engine/models';

export const TIN = '#dcd8e6';
export const BRICK = '#a9566a';
export const TEAL = '#2f7f86';
export const GOLD = '#f0b93f';
const CARD = '#d9a066';

/** A hot water bottle. `lid` is a colour, or null for none. */
export function bottle(
    b: Batch,
    { body = '#f2a38f', lid = C.red as string | null, s = 1 } = {},
) {
    b.cyl(0.2 * s, 0.21 * s, 0.5 * s, body, 0, 0, 0, { sides: 18 });
    b.cyl(0.215 * s, 0.215 * s, 0.05 * s, TIN, 0, 0.02 * s, 0, { sides: 18 });
    b.cyl(0.13 * s, 0.2 * s, 0.1 * s, body, 0, 0.5 * s, 0, { sides: 18 });
    b.cyl(0.12 * s, 0.12 * s, 0.05 * s, TIN, 0, 0.59 * s, 0, { sides: 18 });
    // A flower, like on every flask at home
    for (let i = 0; i < 5; i++)
        b.add(ball(0.035 * s, 8), C.paper, {
            pos: [
                Math.sin(i * 1.26) * 0.05 * s,
                (0.28 + Math.cos(i * 1.26) * 0.05) * s,
                0.195 * s,
            ],
            scale: [1, 1, 0.5],
        });
    b.add(ball(0.03 * s, 8), C.sun, { pos: [0, 0.28 * s, 0.205 * s] });
    b.add(new TorusGeometry(0.13 * s, 0.022 * s, 6, 14, Math.PI), TIN, {
        pos: [0.19 * s, 0.3 * s, 0],
        rot: [0, 0, -Math.PI / 2],
    });
    if (lid)
        b.cyl(0.14 * s, 0.15 * s, 0.17 * s, lid, 0, 0.64 * s, 0, { sides: 16 });
}

/** You look at it from behind, so a left one has its big toe on the right. */
const leftSandal = (b: Batch, x: number) => {
    b.at(x, 0, 0, 0, () => {
        b.box(0.25, 0.08, 0.5, '#e0b27e', 0, 0, 0.03);
        b.cyl(0.125, 0.125, 0.08, '#e0b27e', 0, 0, 0.28, { sides: 14 });
        b.cyl(0.13, 0.13, 0.08, '#e0b27e', 0.02, 0, -0.24, { sides: 14 });
        b.add(ball(0.08, 10), '#c98d55', {
            pos: [0.07, 0.09, -0.3],
            scale: [1, 0.5, 1],
        });
        for (const [dx, r] of [
            [-0.03, 0.045],
            [-0.1, 0.035],
        ])
            b.add(ball(r, 8), '#c98d55', { pos: [dx, 0.09, -0.3] });
        b.add(new TorusGeometry(0.125, 0.045, 6, 12, Math.PI), TEAL, {
            pos: [0, 0.05, -0.12],
            scale: [1.05, 0.9, 1.7],
        });
        // L for left, as on every shoe here
        b.box(0.045, 0.02, 0.2, C.red, -0.045, 0.075, 0.18);
        b.box(0.14, 0.02, 0.045, C.red, 0, 0.075, 0.27);
    });
};

const chair = (b: Batch, legs: readonly (readonly [number, number])[]) => {
    for (const [x, z] of legs) b.box(0.07, 0.42, 0.07, '#a86b3f', x, 0, z);
    b.box(0.56, 0.07, 0.54, C.clay, 0, 0.42, 0);
    for (const side of [-1, 1])
        b.box(0.06, 0.5, 0.06, '#a86b3f', side * 0.22, 0.48, -0.22);
    for (const y of [0.66, 0.86]) b.box(0.5, 0.1, 0.05, C.clay, 0, y, -0.22);
};

const umbrella = (b: Batch, holes: boolean) => {
    const r = 0.55;
    b.add(
        new SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.42),
        '#e4515c',
        { pos: [0, 0.42, 0], scale: [1, 0.8, 1] },
    );
    b.cyl(0.015, 0.015, 0.95, C.wood, 0, 0, 0, { sides: 6 });
    b.add(ball(0.03, 8), C.sun, { pos: [0, 0.88, 0] });
    if (!holes) return;
    // You see the dark inside, and the edges of each hole
    for (const [a, up, size] of [
        [0.2, 0.5, 0.1],
        [1.1, 0.9, 0.08],
        [-0.9, 0.95, 0.1],
        [0.1, 1.05, 0.07],
        [-0.45, 0.55, 0.09],
        [2.3, 0.7, 0.1],
        [-2.2, 0.7, 0.09],
        [3.1, 0.9, 0.08],
    ]) {
        const at = [
            Math.sin(a) * Math.sin(up) * r,
            0.42 + Math.cos(up) * r * 0.8,
            Math.cos(a) * Math.sin(up) * r,
        ] as const;
        b.add(ball(size, 10), INK, { pos: at, scale: [1, 0.45, 1] });
        b.add(new TorusGeometry(size, 0.016, 5, 12), C.paper, {
            pos: [at[0], at[1] + 0.02, at[2]],
            rot: [Math.PI / 2 - Math.cos(a) * up * -0.6, 0, 0],
        });
    }
};

const pot = (b: Batch, y = 0) => {
    b.cyl(0.33, 0.28, 0.32, C.paper, 0, y, 0, { sides: 22 });
    b.cyl(0.34, 0.34, 0.03, TIN, 0, y + 0.31, 0, { sides: 22 });
    b.cyl(0.28, 0.28, 0.02, '#8d84a5', 0, y + 0.33, 0, { sides: 22 });
    for (const side of [-1, 1])
        b.box(0.14, 0.05, 0.16, C.red, side * 0.38, y + 0.22, 0);
};
const potLid = (b: Batch, y = 0) => {
    b.cyl(0.28, 0.38, 0.07, TIN, 0, y, 0, { sides: 22 });
    b.cyl(0.05, 0.05, 0.05, C.red, 0, y + 0.07, 0, { sides: 10 });
};

export const buildGoods = () => ({
    bottleBlue: make((b) => bottle(b, { lid: '#3f74d0', s: 1.15 })),
    fan: make((b) => {
        b.cyl(0.22, 0.26, 0.08, TEAL, 0, 0, 0, { sides: 18 });
        b.cyl(0.04, 0.05, 0.28, TIN, 0, 0.08, -0.03);
        b.add(new TorusGeometry(0.29, 0.025, 6, 24), TEAL, {
            pos: [0, 0.6, 0.05],
        });
        for (let i = 0; i < 6; i++)
            b.box(0.012, 0.56, 0.02, TIN, 0, 0.32, 0.1, {
                rot: [0, 0, (i * Math.PI) / 6],
            });
        for (let i = 0; i < 4; i++)
            b.box(0.13, 0.2, 0.02, C.paper, 0, 0.6, 0.03, {
                rot: [0, 0.3, (i * Math.PI) / 2],
            });
        b.add(ball(0.06, 10), C.sun, { pos: [0, 0.6, 0.11] });
        b.cyl(0.12, 0.12, 0.16, TEAL, 0, 0.52, -0.08, {
            rot: [Math.PI / 2, 0, 0],
        });
        // The handle, large enough to be seen
        b.add(new TorusGeometry(0.13, 0.035, 8, 16, Math.PI), C.red, {
            pos: [0, 0.9, 0],
        });
    }),
    sandals: make((b) => {
        leftSandal(b, -0.19);
        leftSandal(b, 0.19);
    }),
    chair: make((b) =>
        chair(b, [
            [-0.23, 0.22],
            [-0.23, -0.22],
            [0.23, -0.22],
        ]),
    ),
    box: make((b) => {
        b.box(0.66, 0.46, 0.52, CARD, 0, 0, 0);
        b.box(0.68, 0.012, 0.03, '#8a5a3c', 0, 0.455, 0);
        // Red string, both ways round, with a bow
        b.box(0.05, 0.49, 0.55, C.red, 0, -0.01, 0);
        b.box(0.69, 0.49, 0.05, C.red, 0, -0.01, 0);
        for (const side of [-1, 1])
            b.add(new TorusGeometry(0.09, 0.028, 6, 12), C.red, {
                pos: [side * 0.1, 0.54, 0],
                rot: [0.5, 0, side * 0.5],
            });
        b.add(ball(0.045, 8), C.red, { pos: [0, 0.5, 0] });
    }),
    potOnLid: make((b) => {
        potLid(b);
        pot(b, 0.12);
    }),
    lamp: make((b) => {
        b.cyl(0.2, 0.24, 0.07, '#7a62b8', 0, 0, 0, { sides: 18 });
        b.cyl(0.035, 0.035, 0.42, '#7a62b8', 0, 0.07, 0);
        b.tube(
            [
                [0, 0.45, 0],
                [0, 0.72, -0.02],
                [0, 0.78, 0.14],
            ],
            0.03,
            '#7a62b8',
        );
        // The shade looks at you: there is only an empty socket in it
        b.add(new ConeGeometry(0.28, 0.24, 18, 1, true), C.sun, {
            pos: [0, 0.68, 0.24],
            rot: [-1.15, 0, 0],
        });
        b.add(new CircleGeometry(0.25, 18), '#6b4d10', {
            pos: [0, 0.645, 0.315],
            rot: [0.42, 0, 0],
        });
        b.cyl(0.07, 0.07, 0.07, INK, 0, 0.61, 0.34, {
            rot: [Math.PI / 2 + 0.42, 0, 0],
        });
        b.add(new TorusGeometry(0.07, 0.015, 5, 14), TIN, {
            pos: [0, 0.635, 0.385],
            rot: [0.42, 0, 0],
        });
    }),
    umbrella: make((b) => umbrella(b, true)),
});
export type Goods = keyof ReturnType<typeof buildGoods>;

/* Machines */

/** A robot arm: its shoulder turns at y 0.5, its elbow one metre further, then the claw. */
export const ARM = { base: 0.5, upper: 1, lower: 0.85 };
export const buildArm = () => ({
    base: make((b) => {
        b.cyl(0.34, 0.42, 0.4, TEAL, 0, 0, 0, { sides: 18 });
        b.cyl(0.36, 0.36, 0.06, GOLD, 0, 0.36, 0, { sides: 18 });
        b.add(ball(0.2, 14), C.sun, { pos: [0, ARM.base, 0] });
    }),
    upper: make((b) => {
        b.box(0.2, ARM.upper, 0.18, C.sun, 0, 0, 0);
        for (const y of [0.25, 0.5, 0.75])
            b.box(0.21, 0.06, 0.19, INK, 0, y, 0);
        b.add(ball(0.16, 12), GOLD, { pos: [0, ARM.upper, 0] });
    }),
    lower: make((b) => {
        b.box(0.15, ARM.lower, 0.14, C.sun, 0, 0, 0);
        b.add(ball(0.11, 10), TEAL, { pos: [0, ARM.lower, 0] });
        for (const side of [-1, 1])
            b.box(0.06, 0.28, 0.1, TIN, side * 0.1, ARM.lower + 0.02, 0, {
                rot: [0, 0, side * -0.25],
            });
    }),
});

/** What rolls: dark slats with an arrow on every third one, a little longer than the belt. */
export const PITCH = 1.8;
export function buildSlats(long: number, wide: number) {
    return make((b) => {
        const n = Math.ceil((long + PITCH) / 0.3);
        for (let i = 0; i < n; i++)
            b.box(
                0.27,
                0.03,
                wide,
                i % 2 ? '#5d5580' : '#686090',
                i * 0.3 + 0.15,
                0,
                0,
            );
        for (let x = 0.9; x < long + PITCH; x += PITCH)
            for (const side of [-1, 1])
                b.box(0.42, 0.02, 0.09, C.sun, x - 0.02, 0.022, side * 0.14, {
                    rot: [0, side * 0.75, 0],
                });
    });
}

/** The sheets that tell a machine what to do. */
export const buildSheet = (w = 0.3, h = 0.4) =>
    make((b) => {
        b.box(w, h, 0.02, C.paper, 0, 0, 0);
        for (let i = 0; i < 4; i++)
            b.box(
                w * (i === 3 ? 0.4 : 0.72),
                0.022,
                0.03,
                '#8f7f95',
                i === 3 ? -w * 0.16 : 0,
                h * (0.76 - i * 0.17),
                0,
            );
        b.box(w * 0.3, 0.05, 0.05, C.red, 0, h - 0.03, 0);
    });
