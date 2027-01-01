/** Blocks in the mud that come up and go down, one after the other. */
export const BEAT = 2;
/** From 0 (down) to 1 (up). */
export const height = (time: number, i: number) =>
    Math.max(
        0,
        Math.min(
            1,
            0.5 + 0.85 * Math.sin(((time + i * 0.7) / BEAT) * Math.PI * 2),
        ),
    );
/** Somebody can stand on it. */
export const holds = (time: number, i: number) => height(time, i) > 0.5;
