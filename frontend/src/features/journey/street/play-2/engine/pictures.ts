/** The photo and the note. */
import { PlaneGeometry } from 'three';
import { createPictures } from '../../engine/pictures';
import { INK, line, paint, PAPER, type Draw } from '../../engine/print';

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

/** Their size is that of the thing in Bu's paws. */
export const picturesOf = createPictures(() => ({
    phone: {
        map: paint(288, 512, phone),
        shape: new PlaneGeometry(0.14, 0.25),
    },
    slip: { map: paint(378, 512, slip), shape: new PlaneGeometry(0.34, 0.46) },
}));
