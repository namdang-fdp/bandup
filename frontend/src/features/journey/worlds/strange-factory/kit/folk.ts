/** The people of the factory after their portraits. Everything looks towards +z. */
import {
    BoxGeometry,
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
    type BufferGeometry,
} from 'three';
import { buildBody, type Look } from '@/features/town/engine/body';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make } from '../../../street/engine/models';

export type Somebody = 'cuc' | 'thoa' | 'vinh';

const SHIRT = '#fbe3c6';
const OVERALL = '#8f86e0';
const OVERALL_DARK = '#6f66c4';
const RED = '#d8383f';
const HAIR = '#3b2747';

const LOOKS: Record<Somebody, Look> = {
    cuc: {
        top: '#e39a1f',
        collar: '#e39a1f',
        legs: '#9a5f8c',
        shoes: '#5b3350',
        skin: '#f3c19d',
        hair: '#8c6aa0',
        glasses: true,
    },
    thoa: {
        top: SHIRT,
        collar: SHIRT,
        legs: OVERALL,
        shoes: '#d3707c',
        skin: '#eeb48c',
        hair: HAIR,
        short: true,
    },
    vinh: {
        top: SHIRT,
        collar: SHIRT,
        legs: '#a06ad8',
        shoes: '#8a4f45',
        skin: '#dfa075',
        hair: HAIR,
        short: true,
    },
};

/** What is over the shirt, and on the head. */
function dress(who: Somebody): { torso: BufferGeometry; head: BufferGeometry } {
    if (who === 'cuc')
        return {
            torso: make((b) => {
                // A flower, and the watch on its chain
                for (const [dx, dy] of [
                    [-0.03, 0],
                    [0.03, 0],
                    [0, 0.035],
                ])
                    b.add(ball(0.028, 8), RED, {
                        pos: [0.1 + dx, 0.7 + dy, 0.165],
                    });
                b.add(new TorusGeometry(0.1, 0.008, 5, 14, Math.PI), C.sun, {
                    pos: [-0.08, 0.5, 0.19],
                    rot: [-0.15, 0, Math.PI],
                });
                b.cyl(0.055, 0.055, 0.03, C.sun, -0.17, 0.44, 0.2, {
                    rot: [Math.PI / 2, 0, 0],
                });
                for (const y of [0.5, 0.58, 0.66])
                    b.add(ball(0.012, 6), '#a3620d', { pos: [0, y, 0.2] });
            }),
            head: make((b) => {
                // A light streak, pearls and a pin through the bun
                b.add(new SphereGeometry(0.1, 12, 8), '#e9d5ef', {
                    pos: [0.1, 0.41, 0.13],
                    scale: [1.3, 0.5, 0.8],
                });
                for (const side of [-1, 1])
                    b.add(ball(0.03, 8), C.paper, {
                        pos: [side * 0.27, 0.1, 0.02],
                    });
                b.cyl(0.012, 0.012, 0.4, RED, 0, 0.32, -0.1, {
                    rot: [0, 0, 1.25],
                    sides: 6,
                });
                for (let i = 0; i < 5; i++)
                    b.add(ball(0.035, 8), C.paper, {
                        pos: [
                            -0.19 + Math.sin(i * 1.26) * 0.045,
                            0.5 + Math.cos(i * 1.26) * 0.045,
                            -0.04,
                        ],
                    });
                b.add(ball(0.025, 8), C.sun, { pos: [-0.19, 0.5, -0.01] });
            }),
        };
    const color = who === 'thoa' ? OVERALL : '#a06ad8';
    const dark = who === 'thoa' ? OVERALL_DARK : '#7c48b4';
    const wide = who === 'vinh' ? 1.16 : 1;
    return {
        torso: make((b) => {
            b.cyl(0.215 * wide, 0.25 * wide, 0.26, color, 0, 0.36, 0, {
                sides: 16,
            });
            b.box(0.24, 0.2, 0.05, color, 0, 0.58, 0.165, {
                rot: [-0.12, 0, 0],
            });
            b.box(0.13, 0.08, 0.02, dark, 0, 0.62, 0.195, {
                rot: [-0.12, 0, 0],
            });
            for (const side of [-1, 1]) {
                b.box(0.045, 0.26, 0.04, color, side * 0.1, 0.66, 0.13, {
                    rot: [-0.45, 0, side * -0.08],
                });
                b.add(ball(0.018, 8), C.sun, {
                    pos: [side * 0.1, 0.75, 0.165],
                });
                // Pockets, full of spanners
                b.box(0.1, 0.13, 0.07, dark, side * 0.2 * wide, 0.34, 0.1, {
                    rot: [0, side * 0.7, 0],
                });
                if (who === 'vinh')
                    for (const dx of [-0.025, 0.025]) {
                        b.box(
                            0.022,
                            0.14,
                            0.02,
                            C.steel,
                            side * 0.23 + dx,
                            0.42,
                            0.13,
                            { rot: [0, 0, dx * 5] },
                        );
                        b.box(
                            0.05,
                            0.035,
                            0.025,
                            C.steel,
                            side * 0.23 + dx * 1.5,
                            0.55,
                            0.13,
                        );
                    }
            }
            if (who === 'thoa')
                b.box(0.1, 0.24, 0.03, C.sun, -0.25, 0.16, 0.02, {
                    rot: [0, 0, -0.15],
                });
        }),
        head: make((b) => {
            if (who === 'thoa') {
                // The scarf, with its knot at the back
                b.add(
                    new SphereGeometry(
                        0.297,
                        20,
                        10,
                        0,
                        Math.PI * 2,
                        0,
                        Math.PI * 0.42,
                    ),
                    RED,
                    { pos: [0, 0.22, -0.02], rot: [-0.3, 0, 0] },
                );
                for (const side of [-1, 1]) {
                    b.add(new ConeGeometry(0.07, 0.2, 8), RED, {
                        pos: [-0.2 + side * 0.06, 0.16 - side * 0.03, -0.24],
                        rot: [0.5, 0, 2.4 + side * 0.5],
                    });
                    b.add(ball(0.1, 12), HAIR, {
                        pos: [side * 0.23, 0.12, -0.06],
                        scale: [0.6, 1.3, 1],
                    });
                }
                return;
            }
            for (let i = 0; i < 9; i++) {
                const a = (i / 9) * Math.PI * 2;
                b.add(new ConeGeometry(0.06, 0.18, 6), HAIR, {
                    pos: [
                        Math.sin(a) * 0.15,
                        0.47 + (i % 2) * 0.03,
                        Math.cos(a) * 0.13 - 0.03,
                    ],
                    rot: [Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7],
                });
            }
            for (const side of [-1, 1])
                b.add(new BoxGeometry(0.09, 0.02, 0.02), INK, {
                    pos: [side * 0.09, 0.265, 0.235],
                    rot: [0, side * 0.3, side * -0.25],
                });
        }),
    };
}

export const buildFolk = (who: Somebody) => ({
    ...buildBody(LOOKS[who]),
    dress: dress(who),
});
/** Everybody here is a little bigger than in the alley, and much bigger than Bu. */
export const TALL: Record<Somebody, number> = {
    cuc: 1.14,
    thoa: 1.24,
    vinh: 1.3,
};
