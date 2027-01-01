/** What is printed on the papers: small, so only lines. You read them in the corner. */
import { PlaneGeometry } from 'three';
import { createPictures } from '../../engine/pictures';
import { INK, line, paint, PAPER, type Draw } from '../../engine/print';

const sheet =
    (top: string, rows: number): Draw =>
    (ctx, w, h) => {
        ctx.fillStyle = PAPER;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = top;
        ctx.fillRect(0, 0, w, h * 0.2);
        for (let i = 0; i < rows; i++)
            line(
                ctx,
                10,
                '#8f7f95',
                [w * 0.1, h * (0.34 + i * 0.13)],
                [w * (i % 2 ? 0.66 : 0.88), h * (0.34 + i * 0.13)],
            );
        ctx.lineWidth = 9;
        ctx.strokeStyle = INK;
        ctx.strokeRect(4, 4, w - 8, h - 8);
    };
const glass: Draw = (ctx, w, h) => {
    ctx.fillStyle = '#12302f';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9ff0d8';
    ctx.font = `800 ${h * 0.34}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('8:10', w / 2, h * 0.62);
    for (let y = 0; y < h; y += 8) {
        ctx.fillStyle = 'rgba(18, 48, 47, 0.45)';
        ctx.fillRect(0, y, w, 3);
    }
};
const mail: Draw = (ctx, w, h) => {
    ctx.fillStyle = '#dff3ff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d9a90';
    ctx.fillRect(0, 0, w, h * 0.18);
    ctx.fillStyle = '#ba4374';
    ctx.beginPath();
    ctx.arc(w * 0.9, h * 0.09, h * 0.06, 0, Math.PI * 2);
    ctx.fill();
    for (const [y, to] of [
        [0.38, 0.8],
        [0.55, 0.9],
        [0.72, 0.5],
    ])
        line(ctx, 12, '#4f7fc4', [w * 0.1, h * y], [w * to, h * y]);
};

const size = [0.34, 0.44] as const;
export const picturesOf = createPictures(() => ({
    nam: {
        map: paint(256, 332, sheet('#4f7fc4', 3)),
        shape: new PlaneGeometry(...size),
    },
    hoa: {
        map: paint(256, 332, sheet('#c24440', 4)),
        shape: new PlaneGeometry(...size),
    },
    tu: {
        map: paint(256, 332, sheet('#5f7fb8', 5)),
        shape: new PlaneGeometry(...size),
    },
    note: {
        map: paint(256, 332, sheet('#d9693f', 2)),
        shape: new PlaneGeometry(...size),
    },
    tape: { map: paint(256, 192, glass), shape: new PlaneGeometry(0.36, 0.27) },
    mail: { map: paint(256, 192, mail), shape: new PlaneGeometry(0.42, 0.32) },
}));
