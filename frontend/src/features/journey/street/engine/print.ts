/** What is printed on things: drawn once on a canvas, so it stays sharp from close by. */
import { CanvasTexture, SRGBColorSpace } from 'three';

export const INK = '#351d2d';
export const PAPER = '#fffaf0';

export type Draw = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
) => void;
export function paint(w: number, h: number, draw: Draw) {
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
/** Through all of the points. */
export function line(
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
