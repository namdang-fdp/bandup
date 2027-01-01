/** What the wand changes in the tiny world, and what you hide in. */
import { CapsuleGeometry, SphereGeometry, TorusGeometry } from 'three';
import { newId } from '@/features/town/engine/batch';
import { ball, make } from '../../../street/engine/models';
import { plain } from '../place/big';
import { egg } from '../place/parts';
import { MUSHROOM, SPOON, TABLE } from './map';

/** One metre long, lying to the east. It is drawn as long as the wand says. */
export const buildSpoon = () => ({
    bowl: make((b) => {
        const id = newId();
        b.add(ball(0.62, 20), '#d5dde6', {
            pos: [0.55, 0.1, 0],
            scale: [1.25, 0.18, 0.95],
            id,
        });
        b.add(ball(0.5, 18), '#aebccb', {
            pos: [0.55, 0.17, 0],
            scale: [1.2, 0.12, 0.9],
        });
    }),
    handle: make((b) => {
        b.add(new CapsuleGeometry(0.2, 1, 4, 10), '#d5dde6', {
            pos: [0.5, 0.1, 0],
            rot: [0, 0, Math.PI / 2],
            scale: [1, 1, 1],
        });
    }),
});
export const SPOON_BOWL = 1.2;
/** Where the handle begins. */
export const spoonX = SPOON.x - 1.6;

/** The near tile has broken off here. */
export const buildCrack = () =>
    make((b) => {
        plain(b, 1, 0.02, 14, '#8b78a6', -0.5, 0, 0);
        for (let i = 0; i < 9; i++)
            b.blob(
                0.16 + (i % 3) * 0.06,
                '#b3a2cb',
                -0.95 + (i % 2) * 0.12,
                0.05,
                -6 + i * 1.5,
            );
    });

export const buildMushroom = () => ({
    stem: make((b) => {
        b.cyl(0.42, 0.55, 1, '#fdf0dc', 0, 0, 0, { sides: 16 });
    }),
    cap: make((b) => {
        const id = newId();
        b.add(
            new SphereGeometry(MUSHROOM.r, 24, 10, 0, Math.PI * 2, 0, 1.57),
            '#dd4b48',
            { scale: [1.08, 0.42, 1.08], pos: [0, -0.46, 0], id },
        );
        b.cyl(1.2, 0.9, 0.12, '#f6dcc0', 0, -0.56, 0, { sides: 24 });
        for (const [x, z, r] of [
            [0.1, 0.72, 0.2],
            [-0.68, 0.3, 0.16],
            [0.72, -0.1, 0.17],
            [-0.25, -0.65, 0.18],
        ])
            b.add(ball(r, 12), '#fffaf0', {
                pos: [
                    x,
                    -0.46 + 0.46 * Math.sqrt(1 - (x * x + z * z) / 1.55),
                    z,
                ],
                scale: [1, 0.3, 1],
            });
    }),
});

const [X0, X1, Z0, Z1] = TABLE.area;
/** Its top is at 0: the legs go down, into the ground when the table is low. */
export const buildTable = () =>
    make((b) => {
        const [w, d] = [X1 - X0, Z1 - Z0];
        plain(b, w, 0.32, d, '#d99a5b', 0, -0.32, 0);
        for (let z = -d / 2 + 1; z < d / 2; z += 1.2)
            plain(b, w - 0.1, 0.012, 0.04, '#9b6a45', 0, 0, z);
        for (const x of [-1, 1])
            for (const z of [-1, 1])
                plain(
                    b,
                    0.5,
                    4.1,
                    0.5,
                    '#a8683f',
                    x * (w / 2 - 0.45),
                    -4.4,
                    z * (d / 2 - 0.4),
                );
        // What Mrs. Nga has for breakfast
        b.cyl(1, 0.8, 1.5, '#8fd3c8', -1.6, 0, -1.9, { sides: 24 });
        b.add(new TorusGeometry(0.42, 0.1, 8, 16), '#8fd3c8', {
            pos: [-0.5, 0.8, -1.9],
        });
        b.cyl(0.88, 0.88, 0.02, '#7a4632', -1.6, 1.5, -1.9, { sides: 24 });
        b.cyl(1.5, 1.1, 0.14, '#fffaf0', 2.6, 0, -1.7, { sides: 26 });
        b.cyl(0.95, 0.95, 0.26, '#d9a05b', 2.5, 0.14, -1.7, { sides: 22 });
        for (let i = 0; i < 6; i++)
            b.add(ball(0.11, 8), '#7a4632', {
                pos: [
                    2.5 + Math.sin(i * 1.3) * 0.6,
                    0.4,
                    -1.7 + Math.cos(i * 1.3) * 0.55,
                ],
                scale: [1, 0.5, 1],
            });
        for (const [x, z] of [
            [-3.4, 2],
            [0.6, 2.3],
            [4.3, 1.6],
        ])
            b.add(ball(0.13, 8), '#e8bd78', { pos: [x, 0.06, z] });
    });

export const buildPot = (color: string, lid: boolean) =>
    make((b) => {
        const id = newId();
        b.add(ball(1.3, 24), color, {
            pos: [0, 1.05, 0],
            scale: [1, 0.8, 1],
            id,
        });
        b.cyl(0.8, 0.95, 0.2, color, 0, 0, 0, { sides: 22 });
        b.add(new TorusGeometry(0.72, 0.1, 8, 24), '#fffaf0', {
            pos: [0, 1.93, 0],
            rot: [Math.PI / 2, 0, 0],
        });
        b.cyl(0.12, 0.28, 1.1, color, 0.3, 0.85, 1.35, { rot: [0.95, 0, 0] });
        b.add(new TorusGeometry(0.52, 0.13, 8, 18), color, {
            pos: [0.1, 1.1, -1.35],
            rot: [0, Math.PI / 2, 0],
        });
        for (let i = 0; i < 7; i++) {
            const a = (i / 7) * Math.PI * 2;
            b.add(ball(0.17, 10), '#fffaf0', {
                pos: [Math.sin(a) * 1.25, 1.1, Math.cos(a) * 1.25],
                scale: [1, 1, 1],
            });
        }
        if (lid) {
            b.cyl(0.25, 0.78, 0.34, color, 0, 1.95, 0, { sides: 22 });
            b.add(ball(0.19, 12), '#fbd452', { pos: [0, 2.42, 0] });
        } else b.cyl(0.68, 0.68, 0.03, '#351d2d', 0, 1.9, 0, { sides: 22 });
    });
export const buildEgg = () => make((b) => egg(b, 0, 0, 0, 1.5));
