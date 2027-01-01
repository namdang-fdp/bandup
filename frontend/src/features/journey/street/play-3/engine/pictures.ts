/** The papers. Those of the chase all look alike: only who reads them knows which are rumours. */
import { PlaneGeometry } from 'three';
import { createPictures } from '../../engine/pictures';
import { INK, line, paint, PAPER, type Draw } from '../../engine/print';

const sheet: Draw = (ctx, w, h) => {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 9;
    ctx.strokeStyle = INK;
    ctx.strokeRect(5, 5, w - 10, h - 10);
};
const paper: Draw = (ctx, w, h) => {
    sheet(ctx, w, h);
    for (const [y, to] of [
        [0.26, 0.84],
        [0.45, 0.7],
        [0.64, 0.8],
    ])
        line(ctx, 20, INK, [w * 0.16, h * y], [w * to, h * y]);
};
const ghost: Draw = (ctx, w, h) => {
    sheet(ctx, w, h);
    ctx.fillStyle = '#e9def5';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(w * 0.26, h * 0.72);
    ctx.lineTo(w * 0.26, h * 0.38);
    ctx.arc(w / 2, h * 0.38, w * 0.24, Math.PI, 0);
    ctx.lineTo(w * 0.74, h * 0.72);
    for (const [x, y] of [
        [0.66, 0.64],
        [0.58, 0.72],
        [0.5, 0.64],
        [0.42, 0.72],
        [0.34, 0.64],
    ])
        ctx.lineTo(w * x, h * y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    for (const x of [0.41, 0.59]) {
        ctx.beginPath();
        ctx.arc(w * x, h * 0.4, w * 0.045, 0, Math.PI * 2);
        ctx.fill();
    }
    line(ctx, 14, INK, [w * 0.2, h * 0.86], [w * 0.8, h * 0.86]);
};

export const picturesOf = createPictures(() => ({
    paper: {
        map: paint(256, 220, paper),
        shape: new PlaneGeometry(0.56, 0.48),
    },
    ghost: {
        map: paint(256, 320, ghost),
        shape: new PlaneGeometry(0.44, 0.55),
    },
}));
