/** What only the last place has: his face, falling sand, a sea that moves, and an apple. */
import {
    ConeGeometry,
    CylinderGeometry,
    SphereGeometry,
    TorusGeometry,
} from 'three';
import { ball, INK, make, WHITE } from '../../../../street/engine/models';

/** Looks towards +z. As big as on the shelf: the scene makes him grow. */
export const buildFace = () => ({
    eyes: make((b) => {
        for (const side of [-1, 1]) {
            b.add(ball(0.03, 12), WHITE, {
                pos: [side * 0.05, 0.16, 0.115],
                scale: [1, 0.8, 0.5],
            });
            b.add(ball(0.013, 8), INK, {
                pos: [side * 0.046, 0.153, 0.132],
            });
            // Half shut: it is late, and it has been late for very long.
            b.box(0.068, 0.02, 0.03, '#d9a21b', side * 0.05, 0.168, 0.118, {
                rot: [0, 0, side * 0.12],
            });
            b.box(0.075, 0.014, 0.02, INK, side * 0.052, 0.198, 0.122, {
                rot: [0, 0, side * 0.34],
            });
        }
    }),
    mouth: make((b) => {
        b.add(ball(0.03, 14), '#7a2438', {
            pos: [0, 0, 0],
            scale: [1.25, 1, 0.5],
        });
    }),
});
export const buildColumn = () =>
    make((b) => {
        b.add(new CylinderGeometry(0.5, 0.62, 4.3, 16), '#f2b33a', {
            pos: [0, 2.15, 0],
        });
        b.add(new ConeGeometry(0.95, 0.5, 16), '#e6a52e', {
            pos: [0, 0.25, 0],
        });
    });
export const buildHeap = () =>
    make((b) => {
        b.add(new ConeGeometry(0.85, 0.42, 16), '#e6a52e', {
            pos: [0, 0.2, 0],
        });
    });
export const buildPaper = () =>
    make((b) => {
        b.box(0.62, 0.02, 0.82, '#fffaf0', 0, 0, 0);
        for (let i = 0; i < 5; i++)
            b.box(0.44, 0.012, 0.035, INK, 0, 0.016, 0.24 - i * 0.12);
    });
export const buildLampLight = () =>
    make((b) => {
        b.cyl(0.21, 0.43, 0.46, '#ffe08a', 0, 1.49, 0);
    });
/** A strip of sea, 60 metres long. */
export const buildSea = () =>
    make((b) => {
        b.box(60, 0.1, 26, '#3f9fc4', 0, -0.12, -18);
        b.box(60, 0.1, 5, '#5fbcd6', 0, -0.1, -8);
    });
export const buildWave = (seed: number) =>
    make((b) => {
        for (let i = 0; i < 9; i++)
            b.box(
                2.4 + ((i * seed) % 3) * 0.8,
                0.05,
                0.16,
                '#e9fbff',
                i * 6.4 - 26 + ((i * 3 + seed) % 4),
                0,
                ((i * seed) % 5) * 0.14,
            );
    });
/** Bigger than a carriage. */
export const buildApple = () =>
    make((b) => {
        b.add(new SphereGeometry(1.9, 34, 26), '#d8354a', {
            pos: [0, 0, 0],
            scale: [1, 0.92, 1],
        });
        b.add(new SphereGeometry(1.1, 20, 14), '#ee6a6a', {
            pos: [-0.55, 0.45, 0.95],
            scale: [0.8, 0.9, 0.55],
        });
        b.cyl(0.07, 0.1, 0.8, '#6b4a35', 0, 1.5, 0, { rot: [0, 0, 0.2] });
        b.add(ball(0.5, 14), '#5f9e4e', {
            pos: [0.5, 2, 0],
            scale: [1, 0.18, 0.5],
            rot: [0, 0, 0.5],
        });
    });
/** The piece of the ticket, with an apple on its back. */
export const buildPiece = () =>
    make((b) => {
        b.box(0.34, 0.24, 0.015, '#ffe6ad', 0, -0.1, 0);
        b.box(0.34, 0.03, 0.02, '#ba4374', 0, 0.09, 0);
        b.add(ball(0.05, 12), '#d8354a', {
            pos: [0, 0.01, 0.012],
            scale: [1, 0.95, 0.4],
        });
        b.cyl(0.006, 0.006, 0.04, INK, 0, 0.05, 0.02);
    });
export const buildRing = () =>
    make((b) => {
        b.add(new TorusGeometry(0.62, 0.045, 6, 30), '#ffe08a', {
            pos: [0, 0, 0],
            rot: [Math.PI / 2, 0, 0],
        });
    });
/** Points to +x. */
export const buildArrow = () =>
    make((b) => {
        for (const side of [-1, 1])
            b.box(0.7, 0.015, 0.16, '#b06a98', 0, 0, side * 0.21, {
                rot: [0, side * 0.72, 0],
            });
    });
/** It swims on the sand, so that you always see its colour. */
export const buildCarpet = (color: string, wet: boolean) =>
    make((b) => {
        b.box(2.6, 0.035, 2, color, 0, 0, 0);
        for (const s of [-1, 1])
            b.box(0.07, 0.012, 1.8, '#fff0cf', s * 1.1, 0.036, 0);
        if (!wet) return;
        for (const [x, z] of [
            [-0.6, 0.4],
            [0.3, -0.4],
            [0.7, 0.5],
        ])
            b.cyl(0.24, 0.24, 0.012, '#a9dcf2', x, 0.036, z, { sides: 16 });
    });
