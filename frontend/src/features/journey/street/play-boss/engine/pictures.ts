/** What is printed on the things of the stage: small, so only the idea. You read them in the corner. */
import { PlaneGeometry } from 'three';
import { createPictures } from '../../engine/pictures';
import { INK, line, paint, PAPER, type Draw } from '../../engine/print';

const frame = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.lineWidth = 10;
    ctx.strokeStyle = INK;
    ctx.strokeRect(5, 5, w - 10, h - 10);
};
const sheet =
    (top: string | undefined, rows: number): Draw =>
    (ctx, w, h) => {
        ctx.fillStyle = PAPER;
        ctx.fillRect(0, 0, w, h);
        if (top) {
            ctx.fillStyle = top;
            ctx.fillRect(0, 0, w, h * 0.2);
        }
        for (let i = 0; i < rows; i++)
            line(
                ctx,
                11,
                '#8f7f95',
                [w * 0.12, h * (0.36 + i * 0.14)],
                [w * (i % 2 ? 0.66 : 0.86), h * (0.36 + i * 0.14)],
            );
        frame(ctx, w, h);
    };
const camera: Draw = (ctx, w, h) => {
    ctx.fillStyle = '#12302f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3d7f76';
    ctx.fillRect(w * 0.12, h * 0.16, w * 0.76, h * 0.44);
    ctx.fillStyle = '#9ff0d8';
    ctx.font = `800 ${h * 0.2}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('8:12', w / 2, h * 0.84);
    frame(ctx, w, h);
};
const shoes: Draw = (ctx, w, h) => {
    ctx.fillStyle = '#cfe3f2';
    ctx.fillRect(0, 0, w, h);
    for (const x of [0.32, 0.68]) {
        ctx.fillStyle = '#a8503a';
        ctx.beginPath();
        ctx.ellipse(w * x, h * 0.48, w * 0.13, h * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        line(
            ctx,
            9,
            INK,
            [w * (x - 0.09), h * 0.44],
            [w * (x + 0.09), h * 0.44],
        );
    }
    for (const x of [0.2, 0.5, 0.82])
        line(ctx, 12, '#4f9fd8', [w * x, h * 0.8], [w * x, h * 0.9]);
    frame(ctx, w, h);
};

const size = [0.42, 0.54] as const;
export const picturesOf = createPictures(() => ({
    paper: {
        map: paint(256, 330, sheet('#4f7fc4', 4)),
        shape: new PlaneGeometry(...size),
    },
    note: {
        map: paint(256, 330, sheet(undefined, 3)),
        shape: new PlaneGeometry(...size),
    },
    camera: { map: paint(256, 330, camera), shape: new PlaneGeometry(...size) },
    shoes: { map: paint(256, 330, shoes), shape: new PlaneGeometry(...size) },
}));
