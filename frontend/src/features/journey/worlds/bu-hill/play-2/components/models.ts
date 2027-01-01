import { CapsuleGeometry, TorusGeometry } from 'three';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../../street/engine/models';

/** What goes up the line, around the place where hands hold it. */
export const buildThings = () => ({
    mirror: make((b) => {
        b.add(new TorusGeometry(0.27, 0.035, 8, 26), '#e0a53c', {
            pos: [0, 0.1, 0],
            scale: [0.8, 1.2, 1],
        });
        b.add(ball(0.26, 20), '#cfeaf5', {
            pos: [0, 0.1, 0],
            scale: [0.78, 1.18, 0.06],
        });
        for (const [x, y] of [
            [-0.06, 0.16],
            [0.03, 0.06],
        ])
            b.box(0.02, 0.2, 0.01, '#ffffff', x, y, 0.018, {
                rot: [0, 0, -0.6],
            });
        b.add(ball(0.05, 10), C.pink, { pos: [0, 0.44, 0] });
    }),
    eggs: make((b) => {
        b.box(0.5, 0.09, 0.24, '#b9a9bd', 0, -0.02, 0);
        for (let i = 0; i < 10; i++)
            b.add(ball(0.045, 10), i % 3 ? '#fff6e8' : '#f3cfa8', {
                pos: [-0.19 + (i % 5) * 0.095, 0.1, i < 5 ? -0.055 : 0.055],
                scale: [1, 1.25, 1],
            });
    }),
    egg: make((b) => b.add(ball(0.06, 12), '#fff6e8', { scale: [1, 1.25, 1] })),
    ball: make((b) => {
        const id = b.add(ball(0.12, 18), C.red);
        b.add(new TorusGeometry(0.118, 0.014, 6, 24), C.cream, { id });
        b.add(new TorusGeometry(0.118, 0.014, 6, 24), C.cream, {
            rot: [0, Math.PI / 2, 0],
            id,
        });
    }),
    mop: make((b) => {
        b.cyl(0.018, 0.018, 1, C.wood, 0, -0.62, 0, { sides: 8 });
        for (let i = 0; i < 5; i++)
            b.add(
                new CapsuleGeometry(0.03, 0.12, 4, 8),
                i % 2 ? C.cream : '#d9e8f2',
                {
                    pos: [-0.08 + i * 0.04, -0.62, 0.02],
                    rot: [0, 0, (i - 2) * 0.16],
                },
            );
    }),
    bucket: make((b) => {
        b.cyl(0.19, 0.14, 0.27, C.blue, 0, 0, 0, { sides: 18 });
        b.cyl(0.17, 0.17, 0.01, '#9edaf0', 0, 0.265, 0, { sides: 18 });
        b.add(new TorusGeometry(0.18, 0.012, 6, 20, Math.PI), INK, {
            pos: [0, 0.27, 0],
        });
    }),
    straw: make((b) => {
        b.cyl(0.24, 0.18, 0.26, '#b98a55', 0, 0, 0, { sides: 16 });
        for (let i = 0; i < 9; i++)
            b.box(
                0.02,
                0.13,
                0.02,
                '#f0cf72',
                Math.sin(i * 2.3) * 0.13,
                0.2,
                Math.cos(i * 2.3) * 0.13,
                { rot: [Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5] },
            );
        b.cyl(0.2, 0.2, 0.03, '#e6c163', 0, 0.22, 0, { sides: 14 });
    }),
    drop: make((b) => b.add(ball(0.025, 8), '#7cc8ea', { scale: [1, 1.5, 1] })),
    bird: make((b) => {
        const id = b.add(ball(0.07, 12), '#e9a7c0', {
            pos: [0, 0.08, 0],
            scale: [1, 0.95, 1.25],
        });
        b.add(ball(0.05, 12), '#e9a7c0', { pos: [0, 0.16, 0.06], id });
        b.box(0.02, 0.02, 0.05, '#f08a3c', 0, 0.145, 0.12);
        for (const side of [-1, 1])
            b.add(ball(0.01, 6), INK, { pos: [side * 0.025, 0.175, 0.1] });
        b.box(0.05, 0.015, 0.09, '#c9809c', 0, 0.08, -0.12);
    }),
});
/** The label on the tank: too wet to read. */
export const buildLabel = () =>
    make((b) => {
        b.box(0.24, 0.14, 0.01, '#fff6e8', 0, 0, 0);
        for (const [i, w] of [0.17, 0.12, 0.15].entries())
            b.box(
                w,
                0.014,
                0.004,
                '#8f7fb0',
                (i - 1) * 0.01,
                0.03 + i * 0.035,
                0.007,
            );
        b.add(ball(0.03, 8), '#9db7dc', {
            pos: [0.05, 0.05, 0.008],
            scale: [1.2, 1, 0.1],
        });
    });
