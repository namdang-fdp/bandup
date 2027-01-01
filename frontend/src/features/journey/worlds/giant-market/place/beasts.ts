/** Mrs. Nga's hen: an ordinary one, until you are as small as a finger. */
import { ConeGeometry, SphereGeometry } from 'three';
import { newId } from '@/features/town/engine/batch';
import { ball, INK, make } from '../../../street/engine/models';

/** One metre high, looking south, in the parts that move. `neck` is where the head turns. */
export const buildHen = () => ({
    neck: { y: 0.66, z: 0.16 },
    hip: { x: 0.13, y: 0.3 },
    body: make((b) => {
        const id = newId();
        b.add(new SphereGeometry(0.34, 22, 16), '#fdf3e4', {
            pos: [0, 0.48, -0.02],
            scale: [0.86, 0.8, 1.1],
            id,
        });
        b.add(new SphereGeometry(0.2, 18, 12), '#fdf3e4', {
            pos: [0, 0.62, 0.17],
            scale: [0.9, 1.2, 0.9],
            id,
        });
        for (let i = -2; i <= 2; i++)
            b.add(ball(0.13, 12), i % 2 ? '#c9793f' : '#8f4b2c', {
                pos: [i * 0.055, 0.72 - Math.abs(i) * 0.05, -0.42],
                scale: [0.45, 1.5, 0.8],
                rot: [-0.55, 0, -i * 0.2],
            });
        for (const side of [-1, 1]) {
            b.add(ball(0.2, 16), '#eccfa4', {
                pos: [side * 0.27, 0.5, -0.05],
                scale: [0.35, 0.72, 1.15],
                rot: [0.2, 0, 0],
            });
            for (let i = 0; i < 3; i++)
                b.add(ball(0.07, 10), '#c9793f', {
                    pos: [side * 0.3, 0.43 + i * 0.02, -0.2 + i * 0.11],
                    scale: [0.5, 0.7, 1.3],
                });
        }
    }),
    head: make((b) => {
        b.add(ball(0.15, 18), '#fdf3e4', { pos: [0, 0.16, 0.06] });
        for (let i = 0; i < 3; i++)
            b.add(ball(0.055, 10), '#d93a3f', {
                pos: [0, 0.31 - i * 0.008, 0.11 - i * 0.08],
                scale: [0.6, 1.25, 1],
            });
        b.add(new ConeGeometry(0.055, 0.15, 10), '#f2a52c', {
            pos: [0, 0.14, 0.25],
            rot: [Math.PI / 2, 0, 0],
        });
        b.add(ball(0.045, 10), '#d93a3f', {
            pos: [0, 0.05, 0.19],
            scale: [0.8, 1.4, 0.7],
        });
        for (const side of [-1, 1]) {
            b.add(ball(0.04, 10), '#fffaf7', {
                pos: [side * 0.095, 0.2, 0.16],
            });
            b.add(ball(0.024, 8), INK, { pos: [side * 0.105, 0.2, 0.192] });
        }
    }),
    leg: make((b) => {
        b.cyl(0.03, 0.03, 0.3, '#f2a52c', 0, -0.28, 0);
        for (const turn of [-0.5, 0, 0.5])
            b.add(ball(0.035, 8), '#f2a52c', {
                pos: [Math.sin(turn) * 0.1, -0.28, Math.cos(turn) * 0.1],
                scale: [0.7, 0.6, 2.6],
                rot: [0, turn, 0],
            });
    }),
});
