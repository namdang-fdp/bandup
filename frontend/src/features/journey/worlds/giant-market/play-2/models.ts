/** What is in the tower of goods, what you climb with, and the pillows under it. */
import { CapsuleGeometry, SphereGeometry, TorusGeometry } from 'three';
import { newId, type Batch } from '@/features/town/engine/batch';
import { ball, INK, make, WHITE } from '../../../street/engine/models';
import { drawCrate, orange } from '../place/parts';
import type { Ware } from './map';

/** A box with a ribbon, so nobody takes it for a crate of the wall. */
const gift = (b: Batch, color: string, ribbon: string) => {
    b.box(1, 0.92, 0.9, color, 0, 0.02, -0.1);
    b.box(0.16, 0.95, 0.93, ribbon, 0, 0.01, -0.1);
    b.box(1.03, 0.14, 0.93, ribbon, 0, 0.4, -0.1);
};
const hat = (b: Batch) => {
    b.cyl(0.58, 0.58, 0.07, '#7a4bb0', 0, 0.02, 0, { sides: 26 });
    b.cyl(0.34, 0.38, 0.72, '#7a4bb0', 0, 0.08, 0, { sides: 22 });
    b.cyl(0.39, 0.4, 0.15, '#fbd452', 0, 0.1, 0, { sides: 22 });
};
const drum = (b: Batch) => {
    b.cyl(0.52, 0.52, 0.72, '#d9434e', 0, 0.06, 0, { sides: 26 });
    for (const y of [0.04, 0.72])
        b.cyl(0.56, 0.56, 0.12, '#fbd452', 0, y, 0, { sides: 26 });
    b.cyl(0.5, 0.5, 0.05, WHITE, 0, 0.83, 0, { sides: 26 });
    for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        b.add(new CapsuleGeometry(0.018, 0.56, 3, 6), WHITE, {
            pos: [Math.sin(a) * 0.53, 0.44, Math.cos(a) * 0.53],
            rot: [0, a, i % 2 ? 0.35 : -0.35],
        });
    }
};
const book = (b: Batch, color: string, flat = false) => {
    if (flat) {
        b.box(1.15, 0.08, 0.95, color, 0, 0, 0);
        b.box(1.08, 0.2, 0.88, WHITE, 0.02, 0.07, 0);
        b.box(1.15, 0.08, 0.95, color, 0, 0.26, 0);
        b.box(0.5, 0.01, 0.3, '#fbd452', 0, 0.34, 0.1);
        return;
    }
    b.box(0.95, 1.05, 0.08, color, 0, 0.02, 0.16);
    b.box(0.88, 0.97, 0.26, WHITE, 0.02, 0.05, 0);
    b.box(0.95, 1.05, 0.08, color, 0, 0.02, -0.16);
    b.box(0.1, 1.05, 0.36, color, -0.46, 0.02, 0);
    b.box(0.5, 0.2, 0.02, '#fbd452', 0.05, 0.6, 0.21);
};
const umbrella = (b: Batch) => {
    b.cyl(0.035, 0.035, 1.25, '#7a4632', 0, 0, 0);
    b.add(new TorusGeometry(0.11, 0.032, 6, 12, Math.PI), '#7a4632', {
        pos: [0.11, 0.03, 0],
        rot: [0, 0, Math.PI],
    });
    const id = newId();
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        b.add(
            new SphereGeometry(0.72, 4, 7, a, Math.PI / 4, 0, 1.25),
            i % 2 ? '#8b7a4e' : '#a8966a',
            { pos: [0, 0.68, 0], scale: [1, 0.78, 1], id },
        );
    }
    // It is old: somebody has mended it.
    b.box(0.24, 0.2, 0.02, '#c9605c', 0.22, 0.96, 0.52, {
        rot: [-0.75, 0.35, 0.15],
    });
};
export const bag = (b: Batch) => {
    b.box(0.86, 0.6, 0.4, '#fbc93a', 0, 0, 0);
    b.box(0.9, 0.34, 0.44, '#f2b21e', 0, 0.28, 0.01);
    b.add(ball(0.06, 10), WHITE, { pos: [0, 0.32, 0.24] });
    b.add(new TorusGeometry(0.34, 0.035, 6, 18, Math.PI), '#d08a14', {
        pos: [0, 0.6, 0],
    });
};
const BUILD: Record<Ware, (b: Batch) => void> = {
    green1: (b) => gift(b, '#4fa852', WHITE),
    green2: (b) => gift(b, '#4fa852', '#fbd452'),
    green3: (b) => gift(b, '#4fa852', '#f2a3c0'),
    red: (b) => gift(b, '#dd3f3c', WHITE),
    hatLeft: hat,
    drumLeft: drum,
    drumRight: drum,
    book1: (b) => book(b, '#3f7fc4'),
    book2: (b) => book(b, '#b0447e'),
    bookCat: (b) => book(b, '#3a9a8c', true),
    orangeBox: (b) => gift(b, '#f58a1f', WHITE),
    orange: (b) => orange(b, 0, 0, 0, 1),
    umbrella,
    bag,
};
export const buildWares = () =>
    Object.entries(BUILD).map(
        ([id, build]) => [id as Ware, make(build)] as const,
    );

/** Crates and a teapot, one on the other. Nobody should breathe near them. */
export const buildLoose = (seed: number) =>
    make((b) => {
        const colors = ['#d8b078', '#a98fb8', '#c98d55', '#6fa3c4'];
        let y = 0;
        for (let i = 0; i < 3; i++) {
            const w = 0.66 - i * 0.1;
            b.at((i % 2) * 0.06, 0, 0, i * 0.5 + seed, () =>
                drawCrate(b, 0, y, 0, w, 0.46, w, colors[(i + seed) % 4]),
            );
            y += 0.46;
        }
        b.add(ball(0.2, 14), seed % 2 ? '#5fb3b3' : '#e88aa8', {
            pos: [0, y + 0.17, 0],
            scale: [1, 0.85, 1],
        });
        b.cyl(0.03, 0.05, 0.2, '#fbd452', 0.2, y + 0.14, 0, {
            rot: [0, 0, -0.8],
        });
        b.add(ball(0.05, 8), '#fbd452', { pos: [0, y + 0.36, 0] });
    });

export const buildLadder = (h: number) =>
    make((b) => {
        for (const x of [-0.3, 0.3]) b.box(0.08, h, 0.08, '#e0a04e', x, 0, 0);
        for (let y = 0.25; y < h - 0.05; y += 0.3)
            b.box(0.6, 0.06, 0.06, '#f2c77c', 0, y, 0);
    });
const coil = (b: Batch, x: number, y: number, color: string) => {
    for (let i = 0; i < 3; i++)
        b.add(new TorusGeometry(0.15 + i * 0.012, 0.028, 6, 16), color, {
            pos: [x, y, 0.07 + i * 0.045],
            scale: [0.8, 1.15, 1],
        });
};
/** Ten of them, on two boards. */
export const buildRopes = () =>
    make((b) => {
        for (let i = 0; i < 10; i++)
            coil(
                b,
                ((i % 5) - 2) * 0.42,
                i < 5 ? 1.2 : 0.42,
                ['#e8cf9a', '#d9b878', '#cfa560'][i % 3],
            );
    });
export const buildRope = () => make((b) => coil(b, 0, 0.2, '#e8cf9a'));
/** Hangs from the floor above, with knots for your paws. */
export const buildHanging = (h: number) =>
    make((b) => {
        b.cyl(0.035, 0.035, h, '#e8cf9a', 0, 0, 0);
        for (let y = 0.25; y < h; y += 0.32)
            b.add(ball(0.07, 8), '#d9b878', { pos: [0, y, 0] });
    });
export const buildFish = () =>
    make((b) => {
        b.add(ball(0.2, 14), '#6fb4dc', { scale: [1.5, 0.8, 0.5] });
        b.add(ball(0.12, 8), '#4f8fc4', {
            pos: [-0.34, 0, 0],
            scale: [0.7, 1.2, 0.3],
        });
        b.add(ball(0.035, 8), INK, { pos: [0.18, 0.04, 0.09] });
    });
/** So big that a whole tower may fall on them. */
export const buildPillow = (color: string) =>
    make((b) => {
        b.blob(0.9, color, 0, 0.34, 0, { scale: [1.25, 0.42, 1] });
        for (const [x, z] of [
            [-1, -0.75],
            [1, -0.75],
            [-1, 0.75],
            [1, 0.75],
        ])
            b.add(ball(0.13, 8), color, { pos: [x, 0.32, z] });
    });
export const buildFeather = () =>
    make((b) => b.add(ball(0.09, 8), WHITE, { scale: [0.45, 1.5, 0.2] }));
