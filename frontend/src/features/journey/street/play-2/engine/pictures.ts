/** What is printed on things: drawn once on a canvas, so it stays sharp from close by. */
import {
    CanvasTexture,
    CircleGeometry,
    PlaneGeometry,
    SRGBColorSpace,
    type BufferGeometry,
} from 'three';

const INK = '#351d2d';
const PAPER = '#fffaf0';
const TURN = Math.PI * 2;

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
function paint(w: number, h: number, draw: Draw) {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, { width: w, height: h });
    const ctx = canvas.getContext('2d')!;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    draw(ctx, w, h);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
}
function line(
    ctx: CanvasRenderingContext2D,
    width: number,
    color: string,
    ...points: readonly (readonly [number, number])[]
) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.stroke();
}

/** Twenty-five past eight. */
const clock: Draw = (ctx, w) => {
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
    const minutes = 25;
    line(ctx, 22, INK, [r, r], at((8 + minutes / 60) / 12, 0.45));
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

/** The photo Nam took at 8:05: the parcel at the green door. */
const phone: Draw = (ctx, w, h) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d9a90';
    ctx.fillRect(0, 0, w, h * 0.13);
    ctx.fillStyle = '#e8b98c';
    ctx.fillRect(0, h * 0.13, w, h * 0.65);
    ctx.fillStyle = '#2f7f70';
    ctx.fillRect(w * 0.2, h * 0.16, w * 0.6, h * 0.45);
    for (const x of [0.2, 0.5, 0.8])
        line(ctx, 6, INK, [w * x, h * 0.16], [w * x, h * 0.61]);
    ctx.fillStyle = '#9a7a9c';
    ctx.fillRect(0, h * 0.61, w, h * 0.17);
    ctx.fillStyle = '#d9a066';
    ctx.lineWidth = 7;
    ctx.fillRect(w * 0.3, h * 0.46, w * 0.42, h * 0.23);
    ctx.fillStyle = '#ff4f93';
    ctx.fillRect(w * 0.47, h * 0.46, w * 0.08, h * 0.23);
    ctx.strokeStyle = INK;
    ctx.strokeRect(w * 0.3, h * 0.46, w * 0.42, h * 0.23);
    ctx.fillStyle = INK;
    ctx.font = `800 ${h * 0.11}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('8:05', w / 2, h * 0.92);
};

const slip: Draw = (ctx, w, h) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d9a90';
    ctx.fillRect(0, 0, w, h * 0.17);
    ctx.fillStyle = INK;
    ctx.font = `800 ${h * 0.13}px sans-serif`;
    ctx.fillText('8:05 p.m.', w * 0.08, h * 0.34);
    ctx.fillText('Nam', w * 0.08, h * 0.51);
    for (const [y, to] of [
        [0.62, 0.9],
        [0.71, 0.82],
        [0.8, 0.6],
    ])
        line(ctx, 8, '#8f7f95', [w * 0.08, h * y], [w * to, h * y]);
    for (let i = 0; i < 22; i++)
        ctx.fillRect(
            w * (0.62 + i * 0.014),
            h * 0.86,
            1 + (i % 3) * 1.5,
            h * 0.1,
        );
    ctx.lineWidth = 8;
    ctx.strokeStyle = INK;
    ctx.strokeRect(4, 4, w - 8, h - 8);
};

const flat = (w: number, h: number) => new PlaneGeometry(w, h);
/** Their size is that of the thing in Bu's paws. */
export const buildPictures = () =>
    ({
        clock: {
            map: paint(512, 512, clock),
            shape: new CircleGeometry(0.125, 40),
        },
        map: { map: paint(1024, 732, map), shape: flat(0.34, 0.243) },
        phone: { map: paint(288, 512, phone), shape: flat(0.14, 0.25) },
        slip: { map: paint(378, 512, slip), shape: flat(0.34, 0.46) },
    }) satisfies Record<string, { map: CanvasTexture; shape: BufferGeometry }>;
export type Pictures = ReturnType<typeof buildPictures>;
