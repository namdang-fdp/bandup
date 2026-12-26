/** Pixels of the canvas for each pixel of the page, from sharp to coarse. */
const SHARPNESS = [2, 1.5, 1.25, 1, 0.8] as const;
/** Frames a second that a face needs to look alive, and those below which 3D is given up. */
const ENOUGH = 45;
const HOPELESS = 14;
/** Seconds: how long to watch before judging, and to look away after loading or a hidden tab. */
const WINDOW = 1.5;
const SETTLE = 2.5;

/** Draws fewer pixels on a computer that cannot keep up, and says when even that is not enough. */
export function createQuality(screen: number) {
    let level = Math.max(
        0,
        SHARPNESS.findIndex((sharpness) => sharpness <= screen),
    );
    let skip = SETTLE;
    let time = 0;
    let frames = 0;
    let slow = 0;
    return {
        sharpness: () => Math.min(SHARPNESS[level], Math.max(screen, 1)),
        /** Call every frame. True when this computer should not draw the room at all. */
        next(dt: number): boolean {
            if (dt > 1) {
                [skip, time, frames, slow] = [SETTLE, 0, 0, 0];
                return false;
            }
            if (skip > 0) {
                skip -= dt;
                return false;
            }
            time += dt;
            frames++;
            if (time < WINDOW) return false;
            const speed = frames / time;
            [time, frames] = [0, 0];
            slow = speed < ENOUGH ? slow + 1 : 0;
            // One bad moment is no slow computer.
            if (slow < 2) return false;
            slow = 0;
            if (level < SHARPNESS.length - 1) {
                level++;
                return false;
            }
            return speed < HOPELESS;
        },
    };
}
