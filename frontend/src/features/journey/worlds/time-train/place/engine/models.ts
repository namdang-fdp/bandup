/** The four passengers and their things, in the parts that move, looking towards +z. */
import {
    CapsuleGeometry,
    ConeGeometry,
    SphereGeometry,
    TorusGeometry,
    type BufferGeometry,
} from 'three';
import { buildBody, type Look } from '@/features/town/engine/body';
import { C } from '@/features/town/engine/palette';
import { ball, INK, make, WHITE } from '../../../../street/engine/models';
import { PAINT as P } from '../carriages';

export type Rider = 'quang' | 'vy' | 'an' | 'khoa';
const LOOKS: Record<Rider, Look> = {
    quang: {
        top: '#2e3f73',
        collar: '#22305c',
        legs: '#22305c',
        shoes: INK,
        skin: '#e7b28e',
        hair: '#ddd8e4',
        short: true,
    },
    vy: {
        top: C.cream,
        collar: '#d23a4a',
        legs: '#7a5a48',
        shoes: INK,
        skin: '#f3c19d',
        hair: '#33202e',
        short: true,
    },
    an: {
        top: '#fff0cf',
        collar: '#e9cf9c',
        legs: '#7a3f63',
        shoes: '#5b3a4e',
        skin: '#f3c19d',
        hair: '#2b1c26',
        short: true,
    },
    khoa: {
        top: '#3f6fb8',
        collar: '#e8803c',
        legs: '#c8ab84',
        shoes: '#5b3a4e',
        skin: '#f3c9a8',
        hair: '#3b2836',
        short: true,
        camera: true,
    },
};
/** How tall, against the others. */
export const TALL: Record<Rider, number> = {
    quang: 1.24,
    vy: 1.14,
    an: 0.94,
    khoa: 1.16,
};
const mouth = (kind: 'smile' | 'open' | 'flat') =>
    make((b) => {
        if (kind === 'open')
            b.add(ball(0.042, 12), '#7a2438', {
                pos: [0, 0.07, 0.222],
                scale: [0.9, 1.2, 0.5],
            });
        else if (kind === 'smile')
            b.add(new TorusGeometry(0.04, 0.011, 5, 12, Math.PI), INK, {
                pos: [0, 0.095, 0.232],
                rot: [0.25, 0, Math.PI],
            });
        else b.box(0.06, 0.014, 0.014, INK, 0, 0.07, 0.232);
    });

const TOPS: Record<Rider, () => BufferGeometry> = {
    // A cap with a gold badge, and the moustache
    quang: () =>
        make((b) => {
            b.cyl(0.29, 0.26, 0.13, '#22305c', 0, 0.38, -0.08, {
                sides: 20,
                rot: [-0.3, 0, 0],
            });
            b.cyl(0.265, 0.265, 0.05, P.gold, 0, 0.345, -0.065, {
                sides: 20,
                rot: [-0.3, 0, 0],
            });
            b.cyl(0.16, 0.16, 0.022, INK, 0, 0.385, 0.13, {
                rot: [-0.05, 0, 0],
            });
            b.box(0.09, 0.07, 0.03, P.gold, 0, 0.46, 0.17, {
                rot: [-0.3, 0, 0],
            });
            for (const side of [-1, 1]) {
                b.add(new CapsuleGeometry(0.028, 0.07, 4, 8), '#ece8f2', {
                    pos: [side * 0.05, 0.105, 0.24],
                    rot: [0, 0, side * 1.15],
                });
                b.box(0.07, 0.022, 0.02, '#ece8f2', side * 0.09, 0.255, 0.235);
            }
        }),
    vy: () =>
        make((b) => {
            for (const side of [-1, 1])
                b.add(new SphereGeometry(0.13, 12, 9), '#33202e', {
                    pos: [side * 0.2, 0.18, -0.05],
                    scale: [0.7, 1.35, 1],
                });
            b.cyl(0.29, 0.29, 0.06, '#d23a4a', 0, 0.3, -0.02, {
                sides: 18,
                rot: [-0.25, 0, 0],
            });
        }),
    an: () =>
        make((b) => {
            b.add(new ConeGeometry(0.46, 0.27, 20), C.butter, {
                pos: [0, 0.47, -0.1],
                rot: [-0.42, 0, 0],
            });
            b.add(new TorusGeometry(0.45, 0.014, 5, 20), '#c89b4a', {
                pos: [0, 0.35, -0.045],
                rot: [Math.PI / 2 - 0.42, 0, 0],
            });
        }),
    khoa: () =>
        make((b) => {
            for (const [x, y, z, r] of [
                [-0.12, 0.38, 0.15, 0.1],
                [0.03, 0.41, 0.15, 0.1],
                [0.17, 0.36, 0.12, 0.1],
                [-0.2, 0.4, 0, 0.12],
                [0.1, 0.48, -0.03, 0.13],
                [0.22, 0.38, -0.04, 0.11],
            ])
                b.blob(r, '#3b2836', x, y, z, { facets: 1 });
            b.add(new TorusGeometry(0.17, 0.06, 7, 14), '#e8803c', {
                pos: [0, -0.02, 0],
                rot: [Math.PI / 2, 0, 0],
            });
        }),
};
const COATS: Record<Rider, () => BufferGeometry> = {
    quang: () =>
        make((b) => {
            for (let i = 0; i < 3; i++)
                for (const side of [-1, 1])
                    b.add(ball(0.022, 8), P.gold, {
                        pos: [side * 0.065, 0.5 + i * 0.11, 0.215 - i * 0.02],
                    });
            b.cyl(0.226, 0.23, 0.045, P.gold, 0, 0.42, 0, { sides: 16 });
        }),
    vy: () =>
        make((b) => {
            b.box(0.3, 0.4, 0.05, '#d23a4a', 0, 0.3, 0.195, {
                rot: [-0.1, 0, 0],
            });
            b.cyl(0.226, 0.232, 0.05, '#a82a3b', 0, 0.5, 0, { sides: 16 });
        }),
    an: () =>
        make((b) => {
            b.box(0.02, 0.34, 0.02, '#c89b4a', 0, 0.44, 0.205, {
                rot: [-0.15, 0, 0],
            });
        }),
    khoa: () =>
        make((b) => {
            b.box(0.11, 0.38, 0.02, WHITE, 0, 0.42, 0.195, {
                rot: [-0.15, 0, 0],
            });
        }),
};
/** Somebody in the parts that move. */
export function buildRider(who: Rider) {
    const { torso, head, leg, arm } = buildBody(LOOKS[who]);
    const gloves = who === 'quang' || who === 'vy';
    return {
        torso,
        head,
        leg,
        arm,
        coat: COATS[who](),
        top: TOPS[who](),
        glove: gloves
            ? make((b) => {
                  b.add(ball(0.072, 10), WHITE, { pos: [0, -0.3, 0] });
                  b.cyl(0.066, 0.07, 0.05, WHITE, 0, -0.26, 0, { sides: 10 });
              })
            : undefined,
        mouths: {
            smile: mouth('smile'),
            open: mouth('open'),
            flat: mouth('flat'),
        },
    };
}

export const buildPot = () =>
    make((b) => {
        b.cyl(0.21, 0.19, 0.24, P.steel, 0, 0, 0, { sides: 18 });
        b.cyl(0.225, 0.225, 0.03, '#a9a5b8', 0, 0.23, 0, { sides: 18 });
        b.cyl(0.19, 0.19, 0.02, '#e8903c', 0, 0.25, 0, { sides: 16 });
        for (const side of [-1, 1])
            b.box(0.09, 0.04, 0.1, INK, side * 0.25, 0.15, 0);
    });
export const buildLantern = () =>
    make((b) => {
        b.cyl(0.08, 0.09, 0.03, P.gold, 0, -0.52, 0);
        b.cyl(0.06, 0.06, 0.13, C.glassLit, 0, -0.49, 0);
        b.cyl(0.03, 0.09, 0.06, P.gold, 0, -0.36, 0);
    });
export const buildPebble = () => ({
    body: make((b) => {
        b.add(new SphereGeometry(0.13, 14, 9), '#5f9e4e', {
            pos: [0, 0.09, 0],
            scale: [1, 0.72, 1.15],
        });
        for (const [x, z] of [
            [0, 0.04],
            [-0.06, -0.05],
            [0.06, -0.05],
        ])
            b.add(ball(0.042, 8), '#3f7d3c', {
                pos: [x, 0.155, z],
                scale: [1, 0.6, 1],
            });
        b.cyl(0.13, 0.12, 0.03, '#d9c78a', 0, 0.035, 0, {
            sides: 14,
            scale: [1, 1, 1.15],
        });
    }),
    head: make((b) => {
        b.add(ball(0.065, 12), '#9fc96a', { pos: [0, 0.1, 0.18] });
        for (const side of [-1, 1])
            b.add(ball(0.014, 6), INK, { pos: [side * 0.032, 0.125, 0.232] });
    }),
    leg: make((b) => {
        b.add(ball(0.036, 8), '#9fc96a', { pos: [0, 0.02, 0] });
    }),
});
/** His house. `lid` turns at its back edge. */
export const buildBox = () => ({
    box: make((b) => {
        b.box(0.46, 0.04, 0.32, '#8a5238', 0, 0, 0);
        for (const side of [-1, 1]) {
            b.box(0.46, 0.2, 0.03, '#b87a52', 0, 0.02, side * 0.15);
            b.box(0.03, 0.2, 0.32, '#b87a52', side * 0.22, 0.02, 0);
        }
        b.box(0.4, 0.02, 0.26, '#8fbf6a', 0, 0.035, 0);
    }),
    lid: make((b) => {
        b.box(0.48, 0.03, 0.34, '#d9a066', 0, 0, 0.16);
        b.box(0.16, 0.03, 0.04, P.gold, 0, 0.03, 0.16);
    }),
});
export const buildSuitcase = () =>
    make((b) => {
        b.box(0.78, 0.5, 0.26, C.blue, 0, 0, 0);
        for (const x of [-0.24, 0.24])
            b.box(0.07, 0.52, 0.28, '#2f558f', x, 0, 0);
        b.box(0.24, 0.05, 0.05, P.woodDark, 0, 0.53, 0);
        for (const x of [-0.1, 0.1])
            b.box(0.03, 0.05, 0.05, P.gold, x, 0.49, 0);
        b.box(0.13, 0.1, 0.02, C.sun, 0.02, 0.26, 0.135);
    });
export const buildHourglass = () => ({
    frame: make((b) => {
        for (const y of [-0.3, 0.26])
            b.cyl(0.19, 0.19, 0.045, P.gold, 0, y, 0, { sides: 18 });
        for (let i = 0; i < 3; i++) {
            const a = (i * Math.PI * 2) / 3 + 0.5;
            b.cyl(
                0.018,
                0.018,
                0.54,
                P.gold,
                Math.sin(a) * 0.155,
                -0.27,
                Math.cos(a) * 0.155,
                { sides: 6 },
            );
        }
    }),
    glass: make((b) => {
        b.add(new ConeGeometry(0.13, 0.27, 16), '#cfe8f5', {
            pos: [0, 0.125, 0],
            rot: [Math.PI, 0, 0],
        });
        b.add(new ConeGeometry(0.13, 0.27, 16), '#cfe8f5', {
            pos: [0, -0.125, 0],
        });
    }),
    sand: make((b) => {
        b.add(new ConeGeometry(0.11, 0.22, 14), '#f2b33a', {
            pos: [0, -0.11, 0],
        });
    }),
});
/** A hand of the great clock, from its middle up. */
export const buildHand = (long: number, wide: number) =>
    make((b) => {
        b.box(wide, long * 0.86, 0.02, INK, 0, -0.04, 0);
        b.add(new ConeGeometry(wide * 1.5, long * 0.24, 4), INK, {
            pos: [0, long * 0.88, 0],
            scale: [1, 1, 0.3],
        });
        b.add(new TorusGeometry(wide * 1.1, wide * 0.3, 6, 12), INK, {
            pos: [0, long * 0.58, 0],
        });
    });
export const buildBread = (cut: boolean) =>
    make((b) => {
        b.box(0.62, 0.04, 0.34, P.wood, 0, 0, 0);
        if (!cut)
            return void b.add(
                new CapsuleGeometry(0.09, 0.28, 5, 12),
                '#d9923f',
                {
                    pos: [0, 0.12, 0],
                    rot: [0, 0, Math.PI / 2],
                },
            );
        for (let i = 0; i < 5; i++)
            b.cyl(
                0.092,
                0.092,
                0.045,
                i % 2 ? '#e0a050' : '#d9923f',
                -0.2 + i * 0.085,
                0.1,
                0,
                {
                    rot: [0, 0, Math.PI / 2 - 0.35],
                    sides: 12,
                },
            );
    });
export const buildScrew = () =>
    make((b) => {
        b.cyl(0.07, 0.07, 0.03, '#fbe7a0', 0, 0.045, 0, { sides: 10 });
        b.cyl(0.024, 0.014, 0.12, '#e0c060', 0, 0.02, 0.07, {
            rot: [Math.PI / 2, 0, 0],
            sides: 8,
        });
        b.box(0.1, 0.01, 0.018, INK, 0, 0.077, 0);
    });
