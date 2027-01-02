/** What is printed on things in the train. */
import { CircleGeometry, PlaneGeometry } from 'three';
import { createPictures } from '../../../../street/engine/pictures';
import {
    INK,
    line,
    paint,
    PAPER,
    type Draw,
} from '../../../../street/engine/print';

const TURN = Math.PI * 2;
/** The great clock, without its hands. */
const face: Draw = (ctx, w) => {
    const r = w / 2;
    ctx.fillStyle = '#fff3d6';
    ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = '#ffe3a0';
    ctx.beginPath();
    ctx.arc(r, r, r * 0.42, 0, TURN);
    ctx.fill();
    const at = (part: number, far: number) =>
        [
            r + Math.sin(part * TURN) * far * r,
            r - Math.cos(part * TURN) * far * r,
        ] as const;
    for (let i = 0; i < 60; i++)
        line(
            ctx,
            i % 5 ? 3 : 10,
            i % 5 ? '#b87a52' : INK,
            at(i / 60, 0.95),
            at(i / 60, i % 5 ? 0.91 : 0.86),
        );
    ctx.fillStyle = INK;
    ctx.font = `800 ${r * 0.26}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) ctx.fillText(`${i}`, ...at(i / 12, 0.68));
    ctx.fillStyle = '#8a5238';
    ctx.beginPath();
    ctx.arc(r, r, 16, 0, TURN);
    ctx.fill();
};
/** A beach that nobody on this train has ever reached. */
export const beach: Draw = (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.5);
    sky.addColorStop(0, '#8fd3f0');
    sky.addColorStop(1, '#ffe9c4');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fbd452';
    ctx.beginPath();
    ctx.arc(w * 0.74, h * 0.24, h * 0.11, 0, TURN);
    ctx.fill();
    ctx.fillStyle = '#3f9fc4';
    ctx.fillRect(0, h * 0.46, w, h * 0.26);
    for (let i = 0; i < 5; i++)
        line(
            ctx,
            6,
            '#d6f3fa',
            [w * (0.08 + i * 0.19), h * (0.52 + (i % 3) * 0.05)],
            [w * (0.17 + i * 0.19), h * (0.52 + (i % 3) * 0.05)],
        );
    ctx.fillStyle = '#f6d98f';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.74);
    ctx.quadraticCurveTo(w * 0.5, h * 0.62, w, h * 0.72);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = PAPER;
    ctx.beginPath();
    ctx.moveTo(w * 0.3, h * 0.24);
    ctx.lineTo(w * 0.3, h * 0.46);
    ctx.lineTo(w * 0.44, h * 0.46);
    ctx.fill();
    line(ctx, 8, INK, [w * 0.26, h * 0.48], [w * 0.42, h * 0.48]);
};
/** Somebody has counted the days. */
const chalk: Draw = (ctx, w, h) => {
    ctx.fillStyle = '#4f7a80';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 31; i++) {
        const group = Math.floor(i / 5);
        const x = w * (0.14 + (group % 2) * 0.42);
        const y = h * (0.1 + Math.floor(group / 2) * 0.2);
        const n = i % 5;
        if (n < 4)
            line(
                ctx,
                7,
                '#f2f2ea',
                [x + n * w * 0.075, y],
                [x + n * w * 0.075 - 3, y + h * 0.1],
            );
        else
            line(
                ctx,
                7,
                '#f2f2ea',
                [x - w * 0.04, y + h * 0.085],
                [x + w * 0.27, y + h * 0.015],
            );
    }
};
const list: Draw = (ctx, w, h) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ba4374';
    ctx.font = `800 ${h * 0.13}px sans-serif`;
    ctx.fillText('5:05', w * 0.1, h * 0.18);
    for (let i = 0; i < 6; i++)
        line(
            ctx,
            7,
            '#8f7f95',
            [w * 0.1, h * (0.32 + i * 0.1)],
            [w * (0.6 + ((i * 0.13) % 0.3)), h * (0.32 + i * 0.1)],
        );
};
export const trainPictures = createPictures(() => ({
    face: { map: paint(512, 512, face), shape: new CircleGeometry(0.6, 48) },
    sea: { map: paint(640, 420, beach), shape: new PlaneGeometry(0.84, 0.55) },
    chalk: {
        map: paint(512, 820, chalk),
        shape: new PlaneGeometry(1.06, 1.76),
    },
    list: { map: paint(360, 420, list), shape: new PlaneGeometry(0.48, 0.56) },
    /** Written again every minute. */
    time: {
        map: paint(256, 112, () => {}),
        shape: new PlaneGeometry(0.62, 0.27),
    },
}));
export function writeTime(
    { map }: { map: { image: unknown; needsUpdate: boolean } },
    text: string,
) {
    const canvas = map.image as HTMLCanvasElement;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#1d1030';
    ctx.fillRect(0, 0, 256, 112);
    ctx.fillStyle = '#ffb648';
    ctx.font = '800 84px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 60);
    map.needsUpdate = true;
}
