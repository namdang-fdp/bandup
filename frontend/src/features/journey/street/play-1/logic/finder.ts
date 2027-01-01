/** The phone held up like the driver held it: turn it and move it up or down until both pictures agree. */

export type View = { yaw: number; h: number };
/** Radians and metres a second. */
const TURN = 0.42;
const LIFT = 0.6;
/** Near enough, as a part of `fit`. The frame is green from here on, so what is green counts. */
export const CLOSE = 0.88;
/** Seconds you keep it there. */
const KEEP = 0.4;
export const HEIGHTS = { low: 0.3, high: 1.7 };

/** How the two pictures agree, from 0 to 1. */
export function fit(view: View, photo: View) {
    const off =
        Math.abs(view.yaw - photo.yaw) / 0.7 + Math.abs(view.h - photo.h) / 1.6;
    return Math.max(0, 1 - off);
}
export const fits = (view: View, photo: View) => fit(view, photo) > CLOSE;

/** The keys that bring the pictures together. */
export const leads = (view: View, photo: View) => ({
    A: view.yaw < photo.yaw - 0.03,
    D: view.yaw > photo.yaw + 0.03,
    W: view.h < photo.h - 0.06,
    S: view.h > photo.h + 0.06,
});

/** One moment with the keys. `limit` is how far you can turn to each side of the photo. */
export function aim(
    { yaw, h }: View,
    keys: { x: number; z: number },
    photo: View,
    dt: number,
    limit = 0.75,
): View {
    const turned = yaw - keys.x * TURN * dt;
    return {
        yaw: Math.max(photo.yaw - limit, Math.min(photo.yaw + limit, turned)),
        h: Math.max(
            HEIGHTS.low,
            Math.min(HEIGHTS.high, h - keys.z * LIFT * dt),
        ),
    };
}

/** `done` once it has fitted for a moment while you let go of the keys, or for twice as long. */
export function keep(
    held: number,
    now: boolean,
    moves: boolean,
    dt: number,
): { held: number; done: boolean } {
    const next = now ? held + dt * (moves ? 0.5 : 1) : 0;
    return { held: next, done: next >= KEEP };
}
