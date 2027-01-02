/** Things that move or are carried in the town, looking towards +z. */
import { TorusGeometry } from 'three';
import { C } from '@/features/town/kit/draw';
import { ball, INK, make, WHITE } from '../../../street/engine/models';
import { BREAD, CREAM, drawEmblem, type Emblem } from './pieces';

/** Looks towards +x: that is where it drives. */
export const buildBus = () => ({
    body: make((b) => {
        b.box(4.6, 1.35, 1.7, '#f6b93b', 0, 0.45, 0);
        b.box(4.3, 0.24, 1.6, CREAM, -0.05, 1.8, 0);
        b.box(4.64, 0.16, 1.74, C.pink, 0, 0.8, 0);
        for (let i = 0; i < 5; i++)
            for (const side of [-1, 1])
                b.box(
                    0.62,
                    0.55,
                    0.04,
                    '#9fd0e6',
                    -1.75 + i * 0.78,
                    1.08,
                    side * 0.86,
                );
        b.box(0.04, 0.66, 1.4, '#9fd0e6', 2.31, 1, 0);
        b.box(0.5, 1.1, 0.05, CREAM, 1.95, 0.55, 0.86);
        for (const side of [-1, 1])
            b.cyl(0.13, 0.13, 0.06, '#fff2b0', 2.32, 0.55, side * 0.6, {
                rot: [0, 0, Math.PI / 2],
            });
        b.box(0.12, 0.22, 1.72, INK, 2.3, 0.35, 0);
    }),
    wheel: make((b) => {
        b.cyl(0.38, 0.38, 0.24, INK, 0, -0.12, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 18,
        });
        b.cyl(0.18, 0.18, 0.26, CREAM, 0, -0.13, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 10,
        });
    }),
});
export const WHEELS = [
    [-1.5, 0.8],
    [1.5, 0.8],
    [-1.5, -0.8],
    [1.5, -0.8],
] as const;

/** A tray with so many loaves on it, in rows of five, and higher when there are many. */
export const buildTray = (n: number) =>
    make((b) => {
        b.box(1.26, 0.05, 0.72, C.wood, 0, 0, 0);
        for (const side of [-1, 1]) {
            b.box(1.26, 0.1, 0.04, C.wood, 0, 0, side * 0.35);
            b.box(0.04, 0.1, 0.72, C.wood, side * 0.62, 0, 0);
        }
        for (let i = 0; i < n; i++) {
            const layer = Math.floor(i / 20);
            const at = i % 20;
            b.add(ball(0.085, 8), at % 3 ? BREAD : '#c98442', {
                pos: [
                    ((at % 5) - 2) * 0.235,
                    0.11 + layer * 0.12,
                    (Math.floor(at / 5) - 1.5) * 0.16,
                ],
                scale: [1.25, 0.8, 0.85],
            });
        }
    });
export const buildLoaf = () =>
    make((b) => {
        b.add(ball(0.13, 10), BREAD, { scale: [1.5, 0.75, 0.8] });
    });

/** The box of flour, with a wheat ear on it. */
export const buildFlour = () =>
    make((b) => {
        b.box(0.62, 0.44, 0.46, '#d9a066', 0, 0, 0);
        b.box(0.1, 0.45, 0.47, '#f2dfae', 0, 0, 0);
        b.cyl(0.13, 0.13, 0.02, WHITE, 0.17, 0.2, 0.235, {
            rot: [Math.PI / 2, 0, 0],
        });
        for (let i = 0; i < 3; i++)
            b.add(ball(0.03, 6), C.sun, {
                pos: [0.17, 0.15 + i * 0.055, 0.25],
            });
    });

export const buildCart = () => ({
    body: make((b) => {
        b.box(1.5, 0.09, 0.9, C.wood, 0, 0.5, 0);
        for (const side of [-1, 1]) {
            b.box(1.5, 0.22, 0.06, C.red, 0, 0.55, side * 0.44);
            b.box(0.06, 0.22, 0.9, C.red, side * 0.74, 0.55, 0);
            b.add(new TorusGeometry(0.34, 0.05, 6, 20), INK, {
                pos: [0.2, 0.36, side * 0.5],
            });
            for (let i = 0; i < 3; i++)
                b.box(0.62, 0.04, 0.04, CREAM, 0.2, 0.34, side * 0.5, {
                    rot: [0, 0, (i * Math.PI) / 3],
                });
            b.cyl(0.03, 0.03, 0.8, C.wood, -1.05, 0.25, side * 0.32, {
                rot: [0, 0, Math.PI / 2 - 0.15],
                sides: 6,
            });
        }
    }),
    apples: make((b) => {
        for (let i = 0; i < 27; i++)
            b.add(ball(0.13, 10), i % 4 ? '#d8432f' : '#e8b53a', {
                pos: [
                    ((i % 6) - 2.5) * 0.23,
                    0.72 + (i > 17 ? 0.17 : 0),
                    (Math.floor((i % 18) / 6) - 1) * 0.25 + (i > 17 ? 0.06 : 0),
                ],
            });
    }),
});
export const buildApple = () =>
    make((b) => {
        b.add(ball(0.13, 12), '#d8432f', { pos: [0, 0, 0] });
        b.cyl(0.012, 0.012, 0.08, INK, 0, 0.11, 0, { sides: 5 });
    });

export const buildEmblem = (kind: Emblem) =>
    make((b) => {
        for (const side of [-1, 1])
            b.cyl(0.018, 0.018, 0.45, INK, side * 0.32, 0.28, 0, { sides: 6 });
        drawEmblem({ inked: b, ticks: b }, kind);
    });
/** From the sign to the two posts under it. */
export const buildRope = () =>
    make((b) => {
        for (const side of [-1, 1])
            b.tube(
                [
                    [side * 0.45, 0.1, 0.1],
                    [side * 0.9, -0.5, 0.45],
                    [side * 1.5, -1.2, 0.65],
                ],
                0.05,
                '#e8b53a',
            );
        b.add(new TorusGeometry(0.52, 0.05, 6, 20), '#e8b53a', {
            scale: [1.4, 0.5, 1],
            rot: [Math.PI / 2, 0, 0],
        });
    });
/** The two hands of a clock that looks to the south: they turn around z. */
export const buildHands = (r: number) => ({
    hour: make((b) => {
        b.box(0.11, r * 0.5, 0.04, INK, 0, -0.06, 0);
    }),
    minute: make((b) => {
        b.box(0.07, r * 0.8, 0.04, C.pink, 0, -0.08, 0.05);
        b.cyl(0.08, 0.08, 0.05, C.pink, 0, -0.025, 0.06, {
            rot: [Math.PI / 2, 0, 0],
        });
    }),
});
/** The dial at the bus stop, on a post. */
export const buildDial = () =>
    make((b) => {
        b.cyl(0.05, 0.06, 1.2, C.teal, 0, 0, 0, { sides: 8 });
        b.cyl(0.47, 0.47, 0.14, C.teal, 0, 1.53, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 26,
        });
        b.cyl(0.4, 0.4, 0.04, CREAM, 0, 1.58, 0.07, {
            rot: [Math.PI / 2, 0, 0],
            sides: 26,
        });
        for (let i = 0; i < 12; i++) {
            const a = (i * Math.PI) / 6;
            b.box(
                0.025,
                0.07,
                0.01,
                INK,
                Math.sin(a) * 0.34,
                1.6 + Math.cos(a) * 0.34 - 0.035,
                0.1,
                { rot: [0, 0, -a] },
            );
        }
    });
/** The little radio out of Bu's pocket. */
export const buildRadio = () =>
    make((b) => {
        b.box(0.34, 0.24, 0.12, C.pink, 0, 0, 0);
        b.cyl(0.075, 0.075, 0.03, CREAM, -0.08, 0.105, 0.06, {
            rot: [Math.PI / 2, 0, 0],
        });
        b.box(0.1, 0.05, 0.02, '#fff2b0', 0.09, 0.14, 0.065);
        b.cyl(0.008, 0.008, 0.34, C.steel, 0.14, 0.22, 0, {
            sides: 5,
            rot: [0, 0, -0.35],
        });
    });
export const buildNote = () =>
    make((b) => {
        b.add(ball(0.06, 8), C.sun, { scale: [1.2, 0.85, 0.7] });
        b.box(0.02, 0.22, 0.02, C.sun, 0.06, 0, 0);
        b.box(0.1, 0.04, 0.02, C.sun, 0.1, 0.19, 0, { rot: [0, 0, -0.4] });
    });
/** A lamp on a foot, and the bulb that belongs in it. */
export const buildStand = () =>
    make((b) => {
        b.cyl(0.2, 0.25, 0.08, INK, 0, 0, 0);
        b.cyl(0.03, 0.03, 0.85, C.steel, 0, 0.05, 0, { sides: 8 });
        b.cyl(0.09, 0.07, 0.12, C.steel, 0, 0.88, 0, { sides: 10 });
    });
export const buildBulb = (color = '#ffe9a0') =>
    make((b) => {
        b.add(ball(0.19, 16), color, { pos: [0, 0.2, 0], scale: [1, 1.12, 1] });
        b.cyl(0.08, 0.07, 0.1, C.steel, 0, -0.05, 0, { sides: 10 });
    });
/** Folded out of one sheet, and big enough for a rabbit. It flies towards +z. */
export const buildPlane = () =>
    make((b) => {
        for (const side of [-1, 1]) {
            b.box(0.5, 0.02, 1.3, '#fffaf0', side * 0.24, 0.1, -0.1, {
                rot: [0, side * 0.3, side * -0.16],
            });
            b.box(0.02, 0.24, 1.25, '#e8dcf0', side * 0.03, -0.1, 0, {
                rot: [0, 0, side * 0.2],
            });
        }
        b.cyl(0.005, 0.11, 0.5, '#fffaf0', 0, -0.2, 0.72, {
            rot: [Math.PI / 2, 0, 0],
            sides: 4,
        });
    });
/** Somebody cut out of paper. `wool` is for a swimmer who is cold. */
export const buildPaperKid = ({
    color = '#fffaf0',
    wool,
}: { color?: string; wool?: string } = {}) =>
    make((b) => {
        b.cyl(0.15, 0.15, 0.03, color, 0, 0.56, 0, {
            rot: [Math.PI / 2, 0, 0],
            sides: 16,
        });
        b.box(0.24, 0.3, 0.03, wool ?? color, 0, 0.16, 0);
        for (const side of [-1, 1]) {
            b.box(0.07, 0.2, 0.03, color, side * 0.07, 0, 0);
            b.box(0.07, 0.24, 0.03, wool ?? color, side * 0.17, 0.2, 0, {
                rot: [0, 0, side * 0.6],
            });
            b.cyl(0.018, 0.018, 0.02, INK, side * 0.05, 0.58, 0.02, {
                rot: [Math.PI / 2, 0, 0],
                sides: 8,
            });
        }
        b.box(0.07, 0.016, 0.01, INK, 0, 0.5, 0.02);
        if (wool)
            for (const y of [0.22, 0.31, 0.4])
                b.box(0.25, 0.025, 0.035, WHITE, 0, y, 0);
    });
