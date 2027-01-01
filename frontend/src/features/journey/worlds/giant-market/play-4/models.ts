/** What people brought back, and what the two halves of the wand change. */
import { CapsuleGeometry, TorusGeometry } from 'three';
import { ball, INK, make, WHITE } from '../../../street/engine/models';
import { button, plain } from '../place/big';
import { carrot, DARK_WOOD, TILE, WOOD } from '../place/parts';
import { AT, DOOR, GATE, GATE_H, ROPE } from './map';

/** As small as two beans, on a cushion so you see them. */
export const buildShoes = () =>
    make((b) => {
        b.add(ball(0.3, 16), '#f2a3c0', {
            pos: [0, 0.08, 0],
            scale: [1.3, 0.35, 1],
        });
        for (const side of [-1, 1]) {
            b.add(new CapsuleGeometry(0.05, 0.11, 4, 10), '#dd3f3c', {
                pos: [side * 0.09, 0.22, 0.03],
                rot: [Math.PI / 2, 0, side * 0.2],
            });
            b.add(new TorusGeometry(0.038, 0.013, 6, 12), WHITE, {
                pos: [side * 0.08, 0.265, -0.03],
                rot: [Math.PI / 2, 0, 0],
            });
        }
    });
/** Over its rack, down to the floor, and on and on. */
export const buildScarf = () =>
    make((b) => {
        const wide = 0.62;
        for (let i = 0; i < 7; i++)
            b.box(
                wide,
                0.19,
                0.07,
                i % 2 ? '#fbd452' : '#5fa04e',
                0,
                0.06 + i * 0.19,
                0.1,
            );
        b.box(wide, 0.07, 0.24, '#5fa04e', 0, 1.34, 0);
        // Loops on the floor, each over the last one
        let n = 0;
        const way: [number, number, number][] = [];
        for (let x = -1.5; x <= 1.5; x += 0.22)
            way.push([x, 0.45 + Math.sin(x * 2.4) * 0.16, Math.cos(x * 2.4)]);
        for (const [x, z, slope] of way)
            b.box(
                0.25,
                0.045,
                0.5,
                n++ % 2 ? '#fbd452' : '#5fa04e',
                x,
                0.03 + (n % 2) * 0.006,
                z + 0.05,
                { rot: [0, -slope * 0.35, 0] },
            );
    });
/** As big as a table: it leans on the wall. */
export const buildButton = () =>
    make((b) => b.at(0, 0, 0, 0, () => button(b, 0, 0, 0.85, '#e0559a')));

export const DOOR_H = 2.15;
/** One of the boards that make the door too narrow. It is drawn as wide as it is now. */
export const buildBoard = () =>
    make((b) => {
        plain(b, DOOR.board, DOOR_H, 0.14, '#c9a7cf', DOOR.board / 2, 0, 0);
        plain(b, DOOR.board, 0.12, 0.2, WOOD, DOOR.board / 2, DOOR_H, 0);
        plain(b, DOOR.board, 0.12, 0.18, WOOD, DOOR.board / 2, 0.9, 0);
    });
/** It is as long as 1. */
export const buildRope = () => ({
    rope: make((b) => {
        b.cyl(0.045, 0.045, 1, '#e3bd7c', 0, 0, 0, { sides: 10 });
    }),
    end: make((b) => {
        b.add(new TorusGeometry(0.11, 0.035, 8, 16), '#e3bd7c', {
            pos: [0, 0.1, 0],
        });
        b.add(ball(0.07, 10), '#dd4b48', { pos: [0, 0, 0] });
    }),
});
/** One half of the gate. You see through it, and its lock is at the very top. */
export const buildGate = (side: number) =>
    make((b) => {
        const w = (GATE.x1 - GATE.x0) / 2 - 0.05;
        for (const y of [0.15, 1.0, GATE_H - 0.12])
            b.box(w, 0.1, 0.1, WOOD, (side * w) / 2, y, 0);
        for (let i = 0; i < 6; i++)
            b.cyl(
                0.035,
                0.035,
                GATE_H,
                DARK_WOOD,
                side * (0.05 + (i * (w - 0.1)) / 5),
                0,
                0,
            );
        for (let i = 0; i < 6; i++)
            b.add(ball(0.07, 8), TILE, {
                pos: [side * (0.05 + (i * (w - 0.1)) / 5), GATE_H + 0.03, 0],
            });
        if (side > 0) return;
        b.box(
            0.5,
            0.14,
            0.16,
            '#f5b400',
            side * (w - 0.05),
            GATE_H - 0.18,
            0.02,
        );
        b.add(ball(0.09, 10), '#f5b400', {
            pos: [side * (w - 0.25), GATE_H - 0.1, 0.12],
        });
    });
export const buildCarrot = () => make((b) => carrot(b, 0, 0, 0, 1));
export const buildLamp = () =>
    make((b) => {
        b.add(ball(0.3, 14), '#fff0a8', { scale: [1, 0.85, 1] });
        b.cyl(0.13, 0.13, 0.07, '#dd4b48', 0, 0.2, 0);
        b.cyl(0.13, 0.13, 0.07, '#dd4b48', 0, -0.27, 0);
    });
/** Pieces of it on the floor. */
export const buildShards = () =>
    make((b) => {
        for (let i = 0; i < 9; i++) {
            const a = i * 2.4;
            b.box(
                0.1 + (i % 3) * 0.04,
                0.03,
                0.08,
                i % 3 ? '#fff0a8' : '#dd4b48',
                Math.sin(a) * (0.15 + (i % 4) * 0.12),
                0.02,
                Math.cos(a) * (0.15 + (i % 4) * 0.12),
                { rot: [0, a, 0.2] },
            );
        }
    });
/** Flat and wooden, with a lid, for a wand. */
export const buildBox = () =>
    make((b) => {
        b.box(0.6, 0.12, 0.24, '#8f67b8', 0, 0, 0);
        b.box(0.52, 0.02, 0.17, '#f2a3c0', 0, 0.12, 0);
        b.box(0.6, 0.24, 0.05, '#a982cf', 0, 0.1, -0.14, {
            rot: [-0.3, 0, 0],
        });
        b.box(0.3, 0.16, 0.015, WHITE, 0, 0.14, -0.1, { rot: [-0.3, 0, 0] });
    });
/** The complaint book: closed, and open. */
export const buildBook = (open: boolean) =>
    make((b) => {
        if (!open) {
            b.box(0.52, 0.03, 0.66, '#3c5a6e', 0, 0, 0);
            b.box(0.48, 0.1, 0.6, WHITE, 0.01, 0.03, 0);
            b.box(0.52, 0.03, 0.66, '#3c5a6e', 0, 0.13, 0);
            b.box(0.3, 0.01, 0.16, '#fbd452', 0, 0.16, -0.1);
            return;
        }
        b.box(1.06, 0.03, 0.66, '#3c5a6e', 0, 0, 0);
        for (const side of [-1, 1])
            b.box(0.5, 0.07, 0.6, WHITE, side * 0.25, 0.03, 0, {
                rot: [0, 0, side * 0.06],
            });
    });
export const buildNotice = () =>
    make((b) => {
        b.box(0.8, 0.6, 0.02, WHITE, 0, 0, 0);
        for (const [y, w] of [
            [0.44, 0.56],
            [0.34, 0.6],
            [0.2, 0.6],
            [0.1, 0.4],
        ])
            b.box(w, 0.035, 0.01, INK, (w - 0.62) / 2, y, 0.016);
        for (const side of [-1, 1])
            b.add(ball(0.03, 8), '#dd4b48', { pos: [side * 0.35, 0.55, 0.02] });
    });

/** How long the rope is, from a part of 1. */
export const ropeLong = (part: number) =>
    ROPE.short + (ROPE.long - ROPE.short) * Math.max(0, (part - 0.35) / 0.65);
/** Where each thing lies that was brought back. */
export const WARES = [
    [AT.shoes, buildShoes, 0],
    [AT.scarf, buildScarf, 0],
    [AT.button, buildButton, 1],
] as const;
