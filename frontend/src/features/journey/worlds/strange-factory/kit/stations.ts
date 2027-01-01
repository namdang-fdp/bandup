/** Six machines on wheels that stand astride the belt, and the bottle on its way through them. */
import { ConeGeometry, TorusGeometry } from 'three';
import type { Batch } from '@/features/town/engine/batch';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../street/engine/models';
import { bottle, GOLD, TEAL, TIN } from './things';

export type StationId = 'shape' | 'cool' | 'paint' | 'test' | 'lid' | 'wrap';
/** Half of its width along the belt. */
export const HALF = 1.25;

/** An arch on wheels with a handle to push. */
function arch(b: Batch, color: string) {
    for (const x of [-1, 1])
        for (const z of [-0.72, 0.72]) {
            b.box(0.16, 1.5, 0.16, '#5b5378', x * 0.95, 0.14, z);
            b.cyl(0.14, 0.14, 0.1, INK, x * 0.95, 0.09, z, {
                rot: [Math.PI / 2, 0, 0],
                sides: 12,
            });
        }
    b.box(2.16, 0.46, 1.7, color, 0, 1.6, 0);
    b.box(2.24, 0.08, 1.78, GOLD, 0, 1.58, 0);
    // To push it by
    b.box(1.9, 0.07, 0.07, GOLD, 0, 0.82, 0.9);
    for (const x of [-0.95, 0.95]) b.box(0.07, 0.07, 0.24, GOLD, x, 0.82, 0.82);
}

const PARTS: Record<StationId, (b: Batch) => void> = {
    shape: (b) => {
        arch(b, '#e08a62');
        // A press with a mould
        b.cyl(0.2, 0.2, 0.5, TIN, 0, 2.06, 0);
        b.box(0.9, 0.16, 0.9, '#a8532f', 0, 2.5, 0);
        b.box(0.8, 0.34, 0.8, '#a8532f', 0, 1.28, 0);
        b.cyl(0.24, 0.2, 0.12, INK, 0, 1.2, 0);
    },
    cool: (b) => {
        arch(b, '#8cc4ea');
        b.add(new TorusGeometry(0.5, 0.07, 8, 26), '#3f74d0', {
            pos: [0, 2.5, 0.4],
        });
        for (let i = 0; i < 4; i++)
            b.box(0.2, 0.42, 0.04, C.paper, 0, 2.5, 0.4, {
                rot: [0, 0.3, (i * Math.PI) / 2],
            });
        b.add(ball(0.11, 10), C.sun, { pos: [0, 2.5, 0.44] });
        // Ice
        for (const x of [-0.7, -0.35, 0.35, 0.7])
            b.add(new ConeGeometry(0.07, 0.3, 6), C.paper, {
                pos: [x, 1.45, 0.84],
                rot: [Math.PI, 0, 0],
            });
    },
    paint: (b) => {
        arch(b, '#e77fa4');
        for (const [x, color] of [
            [-0.55, '#f2a38f'],
            [0, C.sun],
            [0.55, TEAL],
        ] as const) {
            b.cyl(0.2, 0.2, 0.42, TIN, x, 2.06, 0);
            b.cyl(0.21, 0.21, 0.12, color, x, 2.38, 0);
            b.box(0.1, 0.3, 0.02, color, x + 0.05, 2.18, 0.2);
        }
        for (const x of [-0.45, 0.45])
            b.add(new ConeGeometry(0.14, 0.26, 10), INK, {
                pos: [x, 1.46, 0],
            });
        for (const [x, y, r] of [
            [-0.6, 1.84, 0.1],
            [0.2, 1.76, 0.07],
            [0.72, 1.9, 0.08],
        ])
            b.add(ball(r, 8), C.sun, { pos: [x, y, 0.86], scale: [1, 1, 0.2] });
    },
    test: (b) => {
        arch(b, TEAL);
        // A tap, a tank of hot water and a red thermometer
        b.cyl(0.42, 0.42, 0.6, '#8fd0ee', -0.35, 2.06, 0, { sides: 18 });
        b.cyl(0.45, 0.45, 0.08, TIN, -0.35, 2.66, 0, { sides: 18 });
        b.cyl(0.08, 0.08, 0.36, TIN, 0, 1.25, 0);
        b.box(0.4, 0.07, 0.07, C.red, 0, 1.5, 0.1);
        b.box(0.16, 0.8, 0.08, C.paper, 0.55, 2.06, 0.3);
        b.box(0.07, 0.5, 0.1, C.red, 0.55, 2.16, 0.31);
        b.add(ball(0.11, 10), C.red, { pos: [0.55, 2.14, 0.34] });
    },
    lid: (b) => {
        arch(b, '#9d8fe0');
        b.cyl(0.05, 0.05, 1.8, TIN, 0, 1.55, 0, {
            rot: [0, 0, Math.PI / 2],
        });
        for (const x of [-0.66, -0.22, 0.22, 0.66])
            b.cyl(0.17, 0.19, 0.24, C.red, x, 2.06, 0.1);
        b.cyl(0.19, 0.22, 0.28, C.red, 0, 1.24, 0);
        b.box(0.1, 0.3, 0.1, TIN, 0, 1.45, 0);
    },
    wrap: (b) => {
        arch(b, '#d9a066');
        b.cyl(0.36, 0.36, 1.5, C.paper, 0, 1.68, 0, {
            rot: [0, 0, Math.PI / 2],
            sides: 20,
        });
        b.cyl(0.1, 0.1, 1.7, '#8a5a3c', 0, 1.58, 0, {
            rot: [0, 0, Math.PI / 2],
        });
        b.box(1.3, 0.7, 0.03, C.paper, 0, 1.8, 0.37, { rot: [-0.1, 0, 0] });
        b.box(0.34, 0.3, 0.34, '#c98d55', 0.8, 2.06, -0.5);
    },
};
export const buildStations = () =>
    Object.fromEntries(
        Object.entries(PARTS).map(([id, build]) => [id, make(build)]),
    ) as Record<StationId, ReturnType<typeof make>>;

/** How the bottle looks along the way, and when something went wrong. */
export const buildSamples = () => ({
    lump: make((b) => {
        b.add(ball(0.3, 14), '#e9a07a', {
            pos: [0, 0.27, 0],
            scale: [1.1, 0.9, 1],
        });
        b.add(ball(0.12, 10), '#e9a07a', { pos: [0.2, 0.42, 0.1] });
    }),
    raw: make((b) => bottle(b, { body: '#ff8a5a', lid: null })),
    cooled: make((b) => bottle(b, { body: '#cfc6dd', lid: null })),
    painted: make((b) => bottle(b, { body: '#f2a3c0', lid: null })),
    bubbles: make((b) => {
        bottle(b, { body: '#f2a3c0', lid: null });
        for (let i = 0; i < 22; i++)
            b.add(ball(0.035 + (i % 3) * 0.018, 8), '#ffd3e0', {
                pos: [
                    Math.sin(i * 2.4) * 0.21,
                    0.08 + ((i * 0.37) % 1) * 0.44,
                    Math.cos(i * 2.4) * 0.21,
                ],
            });
    }),
    washed: make((b) => {
        bottle(b, { body: '#eae4f0', lid: null });
        b.cyl(0.42, 0.45, 0.02, '#f2a3c0', 0.05, 0, 0.05, { sides: 18 });
        for (const x of [-0.14, 0, 0.13])
            b.box(0.04, 0.3, 0.02, '#f2a3c0', x, 0, 0.21);
    }),
    lidded: make((b) => bottle(b, { body: '#f2a3c0' })),
    /** In the right order, by the wrong papers. */
    crooked: make((b) => {
        b.at(0, 0, 0, 0, () =>
            bottle(b, { body: '#c9b0c8', lid: null, s: 0.9 }),
        );
        b.add(ball(0.2, 12), '#c9b0c8', { pos: [0.16, 0.2, 0.04] });
        b.cyl(0.15, 0.13, 0.17, C.red, 0.2, 0.46, 0.06, { rot: [0.5, 0, -1] });
        b.box(0.3, 0.22, 0.04, C.paper, -0.12, 0.05, 0.19, {
            rot: [0, -0.3, 0.5],
        });
    }),
    paper: make((b) => {
        bottle(b, { body: '#f2a3c0', lid: null });
        for (const [x, y, z, r] of [
            [0.05, 0.3, 0.16, 0.4],
            [-0.16, 0.14, 0.12, -0.5],
            [0.14, 0.5, 0.06, 1],
        ])
            b.box(0.34, 0.3, 0.05, C.paper, x, y, z, { rot: [0.2, r, r] });
    }),
    box: make((b) => {
        b.box(0.56, 0.72, 0.5, '#d9a066', 0, 0, 0);
        b.box(0.1, 0.73, 0.51, C.butter, 0, 0, 0);
        b.cyl(0.14, 0.14, 0.02, C.red, 0, 0.28, 0.25, {
            rot: [Math.PI / 2, 0, 0],
        });
    }),
});
export type Sample = keyof ReturnType<typeof buildSamples>;
