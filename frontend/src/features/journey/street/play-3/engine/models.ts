/** Lan's headphones, the sign, the card, and somebody you only see from behind. */
import { ConeGeometry, TorusGeometry } from 'three';
import type { Look } from '@/features/town/engine/body';
import { C } from '@/features/town/engine/palette';
import { ball, INK, make, PINK } from '../../engine/models';

export const LOOKS = {
    lan: {
        top: C.teal,
        collar: C.sun,
        legs: '#4d4a78',
        shoes: C.paper,
        skin: '#f3c19d',
        hair: '#3b2a4a',
        plain: true,
    },
    florist: {
        top: C.leaf,
        collar: C.cream,
        legs: '#7a5a86',
        shoes: C.wood,
        skin: '#f0b98f',
        hair: '#6b4a3a',
        skirt: C.blush,
        plain: true,
    },
    blue: {
        top: C.blue,
        collar: C.cream,
        legs: '#5d5470',
        shoes: C.ink,
        skin: '#e0a67f',
        hair: C.ink,
        short: true,
        plain: true,
    },
} satisfies Record<string, Look>;
export type Local = keyof typeof LOOKS;

/** What tells them apart from afar. Around the middle of the head. */
export const extraOf = (who: Local) =>
    make((b) => {
        if (who === 'lan') {
            b.add(new TorusGeometry(0.3, 0.028, 6, 22, Math.PI), PINK, {
                pos: [0, 0.2, 0],
            });
            for (const side of [-1, 1])
                b.cyl(0.095, 0.095, 0.08, PINK, side * 0.3, 0.15, 0, {
                    rot: [0, 0, Math.PI / 2],
                });
        }
        if (who === 'florist')
            for (const [x, y, c] of [
                [-0.16, 0.42, '#d8453f'],
                [0, 0.48, C.sun],
                [0.16, 0.42, PINK],
            ] as const)
                b.add(ball(0.07, 10), c, { pos: [x, y, 0.1] });
        if (who === 'blue')
            b.cyl(0.24, 0.3, 0.16, C.blue, 0, 0.33, -0.03, { sides: 16 });
    });

/** Off the roof of a shop. Its middle is the spot it lies on. */
export const buildSign = () =>
    make((b) => {
        b.box(1.4, 1, 0.12, C.sun, 0, 0.06, 0);
        b.box(1.22, 0.82, 0.14, PINK, 0, 0.15, 0);
        // A bowl with steam: it needs no words
        b.cyl(0.3, 0.17, 0.24, C.cream, 0, 0.3, 0.03, { sides: 18 });
        for (const x of [-0.14, 0, 0.14])
            b.box(0.04, 0.2, 0.02, C.cream, x, 0.62, 0.08, {
                rot: [0, 0, 0.25],
            });
        for (const x of [-0.55, 0.55]) b.box(0.07, 0.3, 0.07, INK, x, 1, 0);
    });

/** Face down, like the one at Bu's door. */
export const buildCard = () =>
    make((b) => {
        b.box(0.34, 0.02, 0.46, '#fff4e6', 0, 0, 0);
        b.box(0.27, 0.02, 0.39, PINK, 0, 0.008, 0);
    });

/** A cloak with a hood and nothing in it. The tail hangs on joints of its own. */
export const buildShadow = () => ({
    body: make((b) => {
        b.add(new ConeGeometry(0.36, 0.95, 14), INK, { pos: [0, 0.62, 0] });
        b.add(ball(0.24, 16), INK, {
            pos: [0, 1.12, 0.02],
            scale: [1, 1.12, 1.05],
        });
        b.add(new ConeGeometry(0.17, 0.3, 10), INK, {
            pos: [0, 1.36, -0.12],
            rot: [-0.7, 0, 0],
        });
    }),
    leg: make((b) => {
        b.cyl(0.06, 0.07, 0.3, INK, 0, -0.3, 0);
        b.box(0.12, 0.07, 0.22, INK, 0, -0.32, 0.04);
    }),
    /** From the cloak to the tip. Long: it is all that anybody will remember. */
    tail: [0.1, 0.13, 0.155, 0.15, 0.1].map((r) =>
        make((b) =>
            b.add(ball(r, 12), INK, {
                pos: [0, 0, -0.14],
                scale: [1, 1, 1.5],
            }),
        ),
    ),
});
