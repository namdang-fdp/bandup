/** What Nam has in his shop. */
import { SphereGeometry, TorusGeometry } from 'three';
import { ball, INK, make, PINK, WHITE } from '../../engine/models';

/** What Bu holds up to have a look at. */
export const buildItems = () => ({
    clock: make((b) => {
        b.cyl(0.15, 0.15, 0.05, INK, 0, -0.025, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 18,
        });
        b.cyl(0.125, 0.125, 0.05, WHITE, 0, -0.025, 0.012, {
            rot: [Math.PI / 2, 0, 0],
            sides: 18,
        });
    }),
    bell: make((b) => {
        b.add(
            new SphereGeometry(0.12, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
            '#fbd452',
            {
                pos: [0, -0.03, 0],
            },
        );
        b.cyl(0.128, 0.128, 0.018, '#d99a1f', 0, -0.034, 0, { sides: 24 });
        b.cyl(0.15, 0.16, 0.04, '#7a4f35', 0, -0.075, 0, { sides: 24 });
        b.cyl(0.018, 0.018, 0.04, INK, 0, 0.08, 0);
        b.add(ball(0.032, 12), PINK, { pos: [0, 0.125, 0] });
        // Where the lamp shines on it
        b.add(ball(0.03, 10), '#fff6cf', {
            pos: [-0.052, 0.045, 0.078],
            scale: [0.8, 1.2, 0.4],
        });
    }),
    map: make((b) => {
        b.box(0.36, 0.26, 0.015, '#cfe3c8', 0, -0.13, 0);
        for (const [x, y] of [
            [-0.1, 0.04],
            [0.08, -0.06],
            [0.12, 0.07],
        ])
            b.add(ball(0.022, 8), '#d9534f', { pos: [x, y, 0.02] });
    }),
    phone: make((b) => {
        b.box(0.17, 0.3, 0.025, INK, 0, -0.15, 0);
        b.box(0.05, 0.008, 0.027, '#8f7f95', 0, 0.134, 0.002);
    }),
    tape: make((b) => {
        b.add(new TorusGeometry(0.1, 0.042, 4, 32), '#f0c564', {
            scale: [1, 1, 1.5],
        });
        b.add(new TorusGeometry(0.066, 0.011, 6, 28), '#a8744a', {
            scale: [1, 1, 4.6],
        });
        // The end that came loose
        b.box(0.1, 0.075, 0.006, '#f6d98f', 0.12, 0.085, 0, {
            rot: [Math.PI / 2, 0, 0.5],
        });
    }),
    ribbon: make((b) => {
        // A bow with two ends
        for (const side of [-1, 1]) {
            b.add(new TorusGeometry(0.06, 0.02, 6, 18), '#ff4f93', {
                pos: [side * 0.08, 0.05, 0],
                rot: [0, 0, side * 0.35],
                scale: [1.25, 0.75, 1.3],
            });
            b.box(0.045, 0.2, 0.012, '#ff4f93', side * 0.045, -0.18, 0, {
                rot: [0, 0, side * 0.32],
            });
        }
        b.add(ball(0.034, 12), '#d92f74', { pos: [0, 0.04, 0.012] });
    }),
});
