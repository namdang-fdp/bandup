/** What the wand makes in the bakery, and the dough itself. */
import {
    CapsuleGeometry,
    CylinderGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import { newId, type Batch } from '@/features/town/engine/batch';
import { ball, INK, make, WHITE } from '../../../street/engine/models';
import { banana, egg } from '../place/parts';
import type { Carried, Made } from './run';

const DOUGH = '#fbe3b2';

/** One metre from its middle to its edge; the run makes it bigger. */
export const buildDough = () =>
    make((b) => {
        const id = newId();
        const lump = (r: number, x: number, y: number, z: number, sy = 0.8) =>
            b.add(new SphereGeometry(r, 26, 18), DOUGH, {
                pos: [x, y, z],
                scale: [1, sy, 1],
                id,
            });
        lump(0.78, 0, 0.2, 0, 0.72);
        for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2;
            const r = 0.3 + ((i * 7) % 4) * 0.03;
            lump(r, Math.sin(a) * (0.94 - r), 0.12, Math.cos(a) * (0.94 - r));
        }
        lump(0.34, 0.25, 0.58, 0.2, 0.7);
        lump(0.28, -0.3, 0.56, -0.12, 0.7);
        // Two bubbles, and a sleepy face
        for (const [x, y, z, s] of [
            [0.45, 0.5, 0.52, 0.09],
            [-0.52, 0.44, 0.45, 0.07],
        ])
            b.add(new SphereGeometry(s, 12, 8), '#fff3d4', {
                pos: [x, y, z],
            });
        for (const side of [-1, 1])
            b.add(new TorusGeometry(0.05, 0.012, 5, 12, Math.PI), INK, {
                pos: [side * 0.16, 0.5, 0.69],
                rot: [-0.5, side * 0.2, Math.PI],
            });
        b.add(new SphereGeometry(0.05, 10, 8), '#c98255', {
            pos: [0, 0.38, 0.76],
            scale: [1.3, 0.8, 0.5],
        });
    });
export const buildBowl = () =>
    make((b) => {
        b.cyl(0.85, 0.55, 0.62, '#8fb8dd', 0, 0.04, 0, { sides: 30 });
        b.add(new TorusGeometry(0.84, 0.05, 8, 30), WHITE, {
            pos: [0, 0.66, 0],
            rot: [Math.PI / 2, 0, 0],
        });
        b.add(new SphereGeometry(0.8, 24, 12), DOUGH, {
            pos: [0, 0.6, 0],
            scale: [1, 0.42, 1],
        });
        for (const [x, z] of [
            [0.2, 0.3],
            [-0.3, 0.1],
            [0.1, -0.3],
        ])
            b.cyl(0.13, 0.13, 0.04, '#ffd94f', x, 0.88, z);
    });
export const buildCake = () =>
    make((b) => {
        b.cyl(0.62, 0.66, 0.05, WHITE, 0, 0, 0, { sides: 26 });
        b.cyl(0.46, 0.5, 0.34, '#dd9a4e', 0, 0.05, 0, { sides: 26 });
        b.cyl(0.47, 0.47, 0.06, '#fff3d4', 0, 0.37, 0, { sides: 26 });
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            b.cyl(
                0.08,
                0.08,
                0.04,
                '#ffd94f',
                Math.sin(a) * 0.32,
                0.43,
                Math.cos(a) * 0.32,
            );
        }
    });
/** As big as a stage for somebody who is as tall as a finger. */
export const buildBiscuit = () =>
    make((b) => {
        b.cyl(0.25, 0.26, 0.05, '#d99a52', 0, -0.045, 0, { sides: 22 });
        for (let i = 0; i < 7; i++) {
            const a = i * 2.4;
            b.add(ball(0.026, 8), '#5b3329', {
                pos: [
                    Math.sin(a) * (0.06 + (i % 3) * 0.06),
                    0.003,
                    Math.cos(a) * (0.06 + (i % 3) * 0.06),
                ],
                scale: [1, 0.5, 1],
            });
        }
    });

function bottle(b: Batch, x: number, two = false) {
    b.cyl(0.13, 0.14, 0.34, WHITE, x, 0, 0, { sides: 16 });
    b.add(new SphereGeometry(0.13, 14, 8), WHITE, { pos: [x, 0.34, 0] });
    b.cyl(0.145, 0.145, 0.13, '#8fb8dd', x, 0.1, 0, { sides: 16 });
    for (const side of two ? [-1, 1] : [0]) {
        b.add(new CylinderGeometry(0.045, 0.06, 0.24, 12), WHITE, {
            pos: [x + side * 0.1, 0.5, 0],
            rot: [0, 0, side * -0.5],
        });
        b.add(new CylinderGeometry(0.055, 0.055, 0.06, 12), '#d9534f', {
            pos: [x + side * 0.165, 0.63, 0],
            rot: [0, 0, side * -0.5],
        });
    }
}
export function garlicAt(b: Batch, x = 0, y = 0, z = 0, s = 1) {
    const id = newId();
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        b.add(new SphereGeometry(0.34, 14, 10), i % 2 ? '#fdf3ee' : '#f1dfe9', {
            pos: [
                x + Math.sin(a) * 0.2 * s,
                y + 0.34 * s,
                z + Math.cos(a) * 0.2 * s,
            ],
            scale: [s * 0.8, s, s * 0.8],
            id,
        });
    }
    b.add(new CapsuleGeometry(0.06, 0.2, 4, 8), '#c9a7bd', {
        pos: [x, y + 0.74 * s, z],
        scale: [s, s, s],
    });
}
const sack = (b: Batch) => {
    b.blob(0.34, '#ead7b4', 0, 0.32, 0, { scale: [1, 1.05, 0.85] });
    b.cyl(0.15, 0.1, 0.12, '#ead7b4', 0, 0.62, 0);
    b.add(new TorusGeometry(0.1, 0.02, 5, 14), '#a8683f', {
        pos: [0, 0.63, 0],
        rot: [Math.PI / 2, 0, 0],
    });
    b.box(0.3, 0.2, 0.02, '#e0559a', 0, 0.22, 0.3);
};

const MADE: Partial<Record<Made, (b: Batch) => void>> = {
    flour: sack,
    flower(b) {
        b.cyl(0.03, 0.04, 0.75, '#5fa04e', 0, 0, 0);
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            b.add(ball(0.16, 12), '#f27aa8', {
                pos: [Math.sin(a) * 0.25, 0.9 + Math.cos(a) * 0.25, 0],
                scale: [1, 1, 0.4],
            });
        }
        b.add(ball(0.16, 12), '#fbd452', {
            pos: [0, 0.9, 0.05],
            scale: [1, 1, 0.6],
        });
        b.add(ball(0.13, 8), '#5fa04e', {
            pos: [0.16, 0.35, 0],
            scale: [1.3, 0.5, 0.4],
            rot: [0, 0, 0.5],
        });
    },
    eggs(b) {
        b.cyl(0.36, 0.28, 0.2, '#d9a86a', 0, 0, 0, { sides: 18 });
        for (const [x, z] of [
            [-0.14, 0],
            [0.14, 0.05],
            [0, -0.14],
            [0.02, 0.16],
        ])
            egg(b, x, 0.12, z, 0.24);
    },
    eggSoup(b) {
        b.add(new SphereGeometry(0.9, 20, 10), '#fffdf4', {
            scale: [1, 0.06, 0.8],
        });
        for (const x of [-0.35, 0.3])
            b.add(new SphereGeometry(0.24, 16, 10), '#ffc93c', {
                pos: [x, 0.05, 0],
                scale: [1, 0.35, 1],
            });
    },
    milk(b) {
        bottle(b, -0.17);
        bottle(b, 0.17);
    },
    twoNecks: (b) => bottle(b, 0, true),
    saltQueue(b) {
        for (let i = 0; i < 9; i++) {
            b.add(ball(0.1, 10), WHITE, {
                pos: [i * 0.28 - 1.1, 0.1 + (i % 2) * 0.03, 0],
            });
            for (const side of [-1, 1])
                b.add(ball(0.014, 6), INK, {
                    pos: [i * 0.28 - 1.1 + side * 0.035, 0.14, 0.09],
                });
        }
    },
    bananaLump(b) {
        b.blob(0.6, '#ffd94f', 0, 0.4, 0, { scale: [1.2, 0.75, 1] });
        for (let i = 0; i < 6; i++)
            banana(
                b,
                Math.sin(i * 1.1) * 0.5,
                0.45 + (i % 2) * 0.2,
                Math.cos(i * 1.1) * 0.4,
                0.5,
            );
    },
    threeGarlics(b) {
        for (const x of [-0.8, 0, 0.8]) garlicAt(b, x, 0, 0, 0.8);
    },
    smoke(b) {
        for (const [x, y, z, r] of [
            [0, 0.5, 0, 0.22],
            [0.2, 0.75, 0.05, 0.17],
            [-0.18, 0.85, -0.05, 0.19],
            [0.05, 1.1, 0, 0.13],
        ])
            b.blob(r, '#8d7f9c', x, y, z, { facets: 2 });
    },
};
export const buildMade = () =>
    Object.entries(MADE).map(
        ([name, build]) => [name as Made, make(build)] as const,
    );
export const buildCarried = (): Record<Carried, ReturnType<typeof make>> => ({
    flour: make(sack),
    eggs: make(MADE.eggs!),
    milk: make(MADE.milk!),
    bananas: make((b) => {
        for (const [z, y] of [
            [-0.12, 0],
            [0, 0.05],
            [0.12, 0],
        ])
            banana(b, 0, y, z, 0.6);
    }),
});
export const buildBanana = () => make((b) => banana(b, 0, 0, 0, 0.62));
export const buildGarlic = () => make((b) => garlicAt(b, 0, -0.5, 0, 1.25));
export const buildSalt = () =>
    make((b) => {
        const id = newId();
        b.cyl(0.1, 1, 1.15, WHITE, 0, 0, 0, { sides: 18, id });
        b.add(ball(0.16, 10), WHITE, { pos: [0, 1.12, 0], id });
        for (let i = 0; i < 16; i++)
            b.box(
                0.07,
                0.07,
                0.07,
                i % 2 ? WHITE : '#dfe9f7',
                Math.sin(i * 2.4) * (0.4 + (i % 4) * 0.2),
                0.55 - (i % 4) * 0.16,
                Math.cos(i * 2.4) * (0.4 + (i % 4) * 0.2),
                { rot: [i, i, 0] },
            );
    });
