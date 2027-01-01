import type { Line } from '../../data/types';
import type { Spot } from '../play-2/data/map';

export type Said = {
    line: Line;
    /** Where it comes from, when that is not somebody who walks around. */
    from?: Spot & { y: number };
    /** Counts up, so the same words twice are two bubbles. */
    n: number;
};

const STAY = 1500;
const TICK = 50;

/** One line after another, each with its bubble and its voice. New lines cut off the old ones. */
export function createTalk(
    say: (line: Line) => Promise<unknown>,
    /** Milliseconds you need to read this, at least. */
    reading: (line: Line) => number,
    show: (said?: Said) => void,
    onLine: (line: Line) => void,
) {
    let turn = 0;
    let n = 0;
    let held = false;
    /** Does not count the time in which the game waits. */
    async function sleep(ms: number) {
        let last = performance.now();
        for (let left = ms; left > 0;) {
            await new Promise((done) => setTimeout(done, Math.min(TICK, left)));
            const now = performance.now();
            if (!held) left -= now - last;
            last = now;
        }
    }
    return {
        async play(lines: readonly Line[], from?: Said['from']) {
            const mine = ++turn;
            for (const line of lines) {
                show({ line, from, n: ++n });
                onLine(line);
                await Promise.all([say(line), sleep(reading(line))]);
                if (mine !== turn) return;
            }
            await sleep(STAY);
            if (mine === turn) show();
        },
        hold(value: boolean) {
            held = value;
        },
        stop() {
            turn++;
        },
    };
}

export type Talk = ReturnType<typeof createTalk>;
