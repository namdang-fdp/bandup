/** What happens by itself, one thing after the other: lines, waits, and what comes between them. */
import type { Line } from '../../../data/types';

export type Cue = Line | number | (() => void);
/** Seconds a line stays before the next one comes. A little more than the bubble needs. */
export const secondsOf = ({ en, vi }: Line) =>
    1.3 + en.length * 0.05 + vi.length * 0.018;

export function createCue(say: (line: Line) => void) {
    let list: Cue[] = [];
    let left = 0;
    return {
        get busy() {
            return left > 0 || list.length > 0;
        },
        play(...next: Cue[]) {
            list = next;
            left = 0;
        },
        stop() {
            list = [];
            left = 0;
        },
        step(dt: number) {
            left -= dt;
            while (left <= 0 && list.length) {
                const next = list.shift()!;
                if (typeof next === 'function') next();
                else if (typeof next === 'number') left = next;
                else {
                    say(next);
                    left = secondsOf(next);
                }
            }
            left = Math.max(0, left);
        },
    };
}
