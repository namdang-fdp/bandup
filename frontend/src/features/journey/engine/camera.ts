/** The world is one picture, 1600 by 900. A view is the part of it on screen. */
export const WORLD = { w: 1600, h: 900 };

export type Size = { w: number; h: number };
export type View = { x: number; y: number; w: number; h: number };
/** Where the island camera looks, and how close: 1 is the whole island or a comfortable part. */
export type Look = { x: number; y: number; zoom: number };

const clamp = (v: number, lo: number, hi: number) =>
    lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));

/** A level: the picture covers the stage and the camera looks at `focus`. Feet stay in. */
export function coverView(stage: Size, focus = 0.5): View {
    const scale = Math.max(stage.w / WORLD.w, stage.h / WORLD.h);
    const w = stage.w / scale;
    const h = stage.h / scale;
    return {
        x: clamp(focus * WORLD.w - w / 2, 0, WORLD.w - w),
        y: (WORLD.h - h) * 0.8,
        w,
        h,
    };
}

/** Pixels of the stage for one of the island, at zoom 1. */
export const islandScale = ({ w, h }: Size) =>
    Math.max(Math.min(w / WORLD.w, h / WORLD.h), h / 1180);

/** The island floats in the sky, so the view may go a little past the picture. */
export function islandView(stage: Size, look: Look): View {
    const scale = islandScale(stage) * look.zoom;
    const w = stage.w / scale;
    const h = stage.h / scale;
    return {
        x: clamp(look.x - w / 2, -80, WORLD.w + 80 - w),
        y: clamp(look.y - h / 2, -200, WORLD.h + 200 - h),
        w,
        h,
    };
}
