/** How much of the full resolution to draw in each direction. */
export const SHARES = [1, 0.8, 0.6] as const;

/** Seconds a frame may take: 50 a second is slow, 55 is smooth. In between nothing changes. */
const SLOW = 1 / 50;
const SMOOTH = 1 / 55;
/**
 * Below 30 a second for so many seconds, longer than it takes to try every size, only the nearest
 * others are drawn.
 */
const CROWDED = 1 / 29;
const PATIENT = 10;
export const FEW = 6;
/** Seconds: how long to watch before judging, and to look away after opening the page or a tab. */
const WINDOW = 2;
const SETTLE = 3;

/** Draws fewer pixels on a computer that cannot keep up, and more again when it can. */
export function createQuality() {
    let level = 0;
    /** Seconds left of not looking. */
    let skip = SETTLE;
    let time = 0;
    let frames = 0;
    /** The mean frame when everything was drawn. */
    let full = 0;
    /** Seconds it has been smooth, and how many of them it takes to try a level up. */
    let smooth = 0;
    let patience = 20;
    let trying = false;
    /** Seconds before looking again when fewer pixels did not help. */
    let rest = 60;
    /** Seconds it has drawn fewer pixels without being smooth. */
    let stuck = 0;
    let people = Infinity;
    /** The usual frame of the last second or so, and how long it has been too slow. */
    let usual = 0;
    let crawl = 0;

    function judge(mean: number) {
        stuck = level > 0 && mean >= SMOOTH ? stuck + WINDOW : 0;
        // `full` may be from a bad moment: draw everything once and measure again.
        if (stuck >= rest) {
            level = 0;
            rest *= 2;
            return;
        }
        if (mean > SLOW) {
            smooth = 0;
            if (level === 0) full = mean;
            if (trying) patience *= 2;
            trying = false;
            if (level < SHARES.length - 1) level++;
            // The pixels are not what is slow, or the browser saves power at 30 a second.
            else if (mean > 0.9 * full) {
                level = 0;
                skip = rest;
                rest *= 2;
            }
            return;
        }
        trying = false;
        smooth = mean < SMOOTH && level > 0 ? smooth + WINDOW : 0;
        if (smooth < patience) return;
        smooth = 0;
        level--;
        trying = true;
    }

    return {
        /** How many of the others to draw, the nearest ones. */
        people: () => people,
        /** Call every frame, with the seconds since the last one. */
        next(dt: number): number {
            if (dt <= 1) {
                usual += (dt - usual) * Math.min(1, dt);
                crawl = usual > CROWDED ? crawl + dt : 0;
                // For the rest of the visit: people who come and go would be worse.
                if (crawl > PATIENT) people = FEW;
            }
            if (dt > 1) [skip, time, frames] = [Math.max(skip, SETTLE), 0, 0];
            else if (skip > 0) skip -= dt;
            else {
                time += Math.min(dt, 0.1);
                frames++;
                if (time >= WINDOW) {
                    judge(time / frames);
                    [time, frames] = [0, 0];
                }
            }
            return SHARES[level];
        },
    };
}
