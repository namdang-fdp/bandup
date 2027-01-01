/** Bu, painted on a canvas of its own: a texture for the scene, or a picture without WebGL. */
import { drawBuFull, type BuAction } from '../bu/sdk/index.mjs';
import type { BuMood } from '../data/types';

/** Pixels of Bu's canvas. Feet stand in the middle, a little above the bottom. */
export const BU_CANVAS = { w: 440, h: 460, footY: 430 };
/** Bu is this many of its own units tall, with ears. */
export const BU_TALL = 350;

export type BuPose = {
    mood: BuMood | 'walk' | 'talk' | 'jump' | 'nod' | 'shake';
    /** Seconds since the mood began. */
    t: number;
    /** Which way it walks: 1 right, -1 left. */
    heading?: number;
    /** How far it has walked, in its own units. */
    distance?: number;
    /** The detective hat, once the box is open. */
    hat?: boolean;
};

export function paintBu(ctx: CanvasRenderingContext2D, pose: BuPose) {
    ctx.clearRect(0, 0, BU_CANVAS.w, BU_CANVAS.h);
    const walking = pose.mood === 'walk';
    const { points } = drawBuFull(ctx, {
        x: BU_CANVAS.w / 2,
        y: BU_CANVAS.footY,
        scale: 1,
        action: pose.mood as BuAction,
        t: pose.t,
        ...(walking && {
            yaw: 58 * (pose.heading ?? 1),
            distance: pose.distance ?? 0,
            travel: false,
        }),
        ...(pose.mood === 'hold' && { prop: 'box' as const }),
    });
    if (pose.hat) paintHat(ctx, points.head.x, points.head.y - 52);
}

/** A checked cap with a peak at both ends, between Bu's ears. */
function paintHat(ctx: CanvasRenderingContext2D, x: number, y: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#3b1d4f';
    const shape = (fill: string, path: () => void) => {
        ctx.beginPath();
        path();
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.stroke();
    };
    shape('#a8672f', () => ctx.ellipse(0, 6, 82, 14, 0, 0, Math.PI * 2));
    shape('#c98a45', () => {
        ctx.moveTo(-54, 6);
        ctx.bezierCurveTo(-52, -58, 52, -58, 54, 6);
    });
    shape('#7a3f22', () => ctx.rect(-53, -8, 106, 13));
    shape('#e8468a', () => ctx.arc(0, -43, 8, 0, Math.PI * 2));
    ctx.restore();
}
