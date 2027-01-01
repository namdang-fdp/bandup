/** Things next to a door, and what comes from the roof. */
import { ConeGeometry, SphereGeometry, TorusGeometry } from 'three';
import { C } from '@/features/town/engine/palette';
import { ball, INK, make } from '../../engine/models';

const UMBRELLA = { magenta: '#e0348a', blue: '#3f86e0' };

/** Open, and on its side to dry. Its top looks at you. */
export const umbrella = (color: keyof typeof UMBRELLA) =>
    make((b) => {
        const paint = UMBRELLA[color];
        b.add(new ConeGeometry(0.56, 0.34, 8, 1, false), paint, {
            pos: [0, 0.5, 0.14],
            rot: [1.15, 0, 0],
        });
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
            b.add(ball(0.03, 6), C.cream, {
                pos: [
                    Math.sin(a) * 0.54,
                    0.5 - 0.07 + Math.cos(a) * 0.5,
                    Math.cos(a) * -0.2 - 0.02,
                ],
            });
        }
        b.cyl(0.018, 0.018, 0.62, INK, 0, 0.2, -0.16, { rot: [1.15, 0, 0] });
    });

export const roses = () =>
    make((b) => {
        b.cyl(0.24, 0.17, 0.34, '#c9764f', 0, 0, 0);
        b.cyl(0.27, 0.27, 0.07, '#d98a62', 0, 0.3, 0);
        b.blob(0.27, '#3f8f5c', 0, 0.55, 0);
        for (const [x, y, z] of [
            [-0.16, 0.66, 0.16],
            [0.13, 0.72, 0.15],
            [0, 0.52, 0.27],
            [0.24, 0.52, 0.12],
            [-0.26, 0.48, 0.1],
        ])
            b.add(ball(0.085, 10), '#ff5c8f', { pos: [x, y, z] });
    });

export const bucket = () =>
    make((b) => {
        b.cyl(0.26, 0.19, 0.36, '#6fa8c9', 0, 0, 0, { sides: 18 });
        b.cyl(0.28, 0.28, 0.05, '#d9ecf2', 0, 0.33, 0, { sides: 18 });
        b.cyl(0.23, 0.23, 0.02, '#3d5fa8', 0, 0.365, 0, { sides: 18 });
        b.add(new TorusGeometry(0.25, 0.014, 5, 16, Math.PI), INK, {
            pos: [0, 0.33, 0],
            rot: [0.5, 0, 0],
        });
    });

/** With one leg too few. */
export const chair = () =>
    make((b) => {
        const lean = { rot: [0, 0, -0.3] as const };
        b.box(0.44, 0.05, 0.42, C.wood, 0, 0.32, 0, lean);
        for (const z of [-0.17, 0.17])
            b.box(0.05, 0.42, 0.05, C.wood, -0.18, 0, z);
        b.box(0.05, 0.24, 0.05, C.wood, 0.2, 0, -0.17, lean);
        for (const y of [0.55, 0.72])
            b.box(0.05, 0.1, 0.42, C.wood, -0.15 + (y - 0.5) * 0.3, y, 0, lean);
        for (const z of [-0.18, 0.18])
            b.box(0.05, 0.5, 0.05, C.wood, -0.13, 0.36, z, lean);
        // The leg that came off
        b.box(0.4, 0.05, 0.05, C.wood, 0.28, 0, 0.34, { rot: [0, 0.6, 0] });
    });

export const radioBox = () =>
    make((b) => {
        b.box(0.56, 0.3, 0.16, '#d9583f', 0, 0, 0);
        b.cyl(0.1, 0.1, 0.02, C.cream, -0.14, 0.05, 0.085, {
            rot: [Math.PI / 2, 0, 0],
        });
        b.box(0.22, 0.09, 0.01, '#fff1b8', 0.12, 0.15, 0.085);
        for (const x of [0.06, 0.18])
            b.cyl(0.028, 0.028, 0.03, INK, x, 0.06, 0.09, {
                rot: [Math.PI / 2, 0, 0],
            });
        b.cyl(0.008, 0.008, 0.5, INK, 0.25, 0.28, 0, { rot: [0, 0, -0.35] });
    });

/** Its sill is at y = 0. */
export const windowFrame = () =>
    make((b) => {
        b.box(1.1, 0.08, 0.2, C.wood, 0, -0.08, 0.06);
        b.box(1.06, 0.07, 0.12, C.wood, 0, 0.7, 0.04);
        for (const x of [-0.49, 0.49])
            b.box(0.08, 0.72, 0.12, C.wood, x, 0, 0.04);
    });
/** Turns around x = 0. */
export const shutter = () =>
    make((b) => {
        b.box(0.45, 0.68, 0.04, '#3f8f95', 0.225, 0, 0);
        for (const y of [0.12, 0.26, 0.4, 0.54])
            b.box(0.35, 0.05, 0.05, '#2f6f78', 0.225, y, 0.005);
    });

export const waterDrop = () => new SphereGeometry(0.1, 8, 6);
