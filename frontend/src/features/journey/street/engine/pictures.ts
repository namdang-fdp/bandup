/** Pictures on things. The clock and the map hang in Nam's shop in every chapter. */
import {
    CircleGeometry,
    PlaneGeometry,
    type BufferGeometry,
    type CanvasTexture,
} from 'three';
import { INK, line, paint, PAPER, type Draw } from './print';
import type { StreetState } from './state';

export type Printed = { map: CanvasTexture; shape: BufferGeometry };
/** Draws them once for each visit, and lets go of them in the end. */
export function createPictures<K extends string>(
    build: (street: Pick<StreetState, 'map'>) => Record<K, Printed>,
) {
    const made = new WeakMap<object, Record<K, Printed>>();
    return (street: Pick<StreetState, 'map' | 'onDispose'>) => {
        const old = made.get(street);
        if (old) return old;
        const pictures = build(street);
        made.set(street, pictures);
        street.onDispose(() => {
            for (const { map, shape } of Object.values<Printed>(pictures)) {
                map.dispose();
                shape.dispose();
            }
        });
        return pictures;
    };
}

const TURN = Math.PI * 2;

const clock =
    ([hours, minutes]: readonly [number, number]): Draw =>
    (ctx, w) => {
        const r = w / 2;
        ctx.fillStyle = PAPER;
        ctx.fillRect(0, 0, w, w);
        const at = (part: number, far: number) =>
            [
                r + Math.sin(part * TURN) * far * r,
                r - Math.cos(part * TURN) * far * r,
            ] as const;
        for (let i = 0; i < 60; i++)
            line(
                ctx,
                i % 5 ? 3 : 9,
                INK,
                at(i / 60, 0.93),
                at(i / 60, i % 5 ? 0.88 : 0.82),
            );
        ctx.fillStyle = INK;
        ctx.font = `800 ${r * 0.27}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let i = 1; i <= 12; i++) ctx.fillText(`${i}`, ...at(i / 12, 0.66));
        line(
            ctx,
            22,
            INK,
            [r, r],
            at(((hours % 12) + minutes / 60) / 12, 0.45),
        );
        line(ctx, 14, INK, [r, r], at(minutes / 60, 0.76));
        ctx.fillStyle = '#ba4374';
        ctx.beginPath();
        ctx.arc(r, r, 16, 0, TURN);
        ctx.fill();
    };

/** The town with its canal, its roads and the way Nam drove tonight. */
const map: Draw = (ctx, w, h) => {
    const at = (x: number, y: number) => [x * w, y * h] as const;
    ctx.fillStyle = '#d5e6c6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b4d3a0';
    for (const [x, y, a, b] of [
        [0.03, 0.05, 0.17, 0.24],
        [0.72, 0.62, 0.24, 0.3],
        [0.4, 0.1, 0.13, 0.16],
    ])
        ctx.fillRect(x * w, y * h, a * w, b * h);
    line(
        ctx,
        h * 0.12,
        '#86b9dc',
        at(-0.1, 0.52),
        at(0.35, 0.44),
        at(1.1, 0.3),
    );
    const roads = [
        [at(0.28, 0), at(0.24, 1)],
        [at(0.62, 0), at(0.6, 1)],
        [at(0, 0.76), at(1, 0.68)],
        [at(0, 0.24), at(0.62, 0.2), at(1, 0.08)],
        [at(0.84, 0), at(0.86, 0.7)],
    ];
    for (const road of roads) line(ctx, h * 0.065, '#a08c94', ...road);
    for (const road of roads) line(ctx, h * 0.045, PAPER, ...road);
    // Houses along them
    ctx.fillStyle = '#d99a7a';
    for (let i = 0; i < 44; i++) {
        const x = 0.02 + ((i * 0.137) % 0.94);
        const y = [0.31, 0.62, 0.84, 0.13][i % 4] + (i % 3) * 0.018;
        ctx.fillRect(x * w, y * h, w * 0.022, h * 0.04);
    }
    ctx.setLineDash([16, 18]);
    line(
        ctx,
        9,
        '#ba4374',
        at(0.19, 0.3),
        at(0.27, 0.28),
        at(0.25, 0.73),
        at(0.6, 0.71),
        at(0.61, 0.25),
        at(0.68, 0.22),
    );
    ctx.setLineDash([]);
};

/** As big as in Bu's paws. */
export const wallPictures = createPictures(({ map: { time = [8, 25] } }) => ({
    clock: {
        map: paint(512, 512, clock(time)),
        shape: new CircleGeometry(0.125, 40),
    },
    map: {
        map: paint(1024, 732, map),
        shape: new PlaneGeometry(0.34, 0.243),
    },
}));
