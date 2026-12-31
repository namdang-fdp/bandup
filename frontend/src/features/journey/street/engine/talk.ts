import type { Line } from '../../data/types';
import type { Spot } from '../data/map';

export type Said = {
    line: Line;
    /** Where it comes from, when that is not somebody who walks around. */
    from?: Spot & { y: number };
    /** Counts up, so the same words twice are two bubbles. */
    n: number;
};

/** Milliseconds you need to read this, at least. */
const reading = (text: string) => 900 + text.length * 48;
const STAY = 1500;

/** One line after another, each with its bubble and its voice. New lines cut off the old ones. */
export function createTalk(
    say: (line: Line) => Promise<unknown>,
    show: (said?: Said) => void,
    onLine: (line: Line) => void,
) {
    let turn = 0;
    let n = 0;
    const sleep = (ms: number) =>
        new Promise<void>((done) => setTimeout(done, ms));
    return {
        async play(lines: readonly Line[], from?: Said['from']) {
            const mine = ++turn;
            for (const line of lines) {
                show({ line, from, n: ++n });
                onLine(line);
                await Promise.all([say(line), sleep(reading(line.en))]);
                if (mine !== turn) return;
            }
            await sleep(STAY);
            if (mine === turn) show();
        },
        stop() {
            turn++;
        },
    };
}

export type Talk = ReturnType<typeof createTalk>;
