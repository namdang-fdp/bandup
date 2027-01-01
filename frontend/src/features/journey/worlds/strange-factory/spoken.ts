/** What is said aloud, for the one who makes the voices. Nothing that is only thought or read. */
import { questionOf, type Ask } from './kit/ask';
import * as one from './play-1/data';
import * as two from './play-2/data';
import * as three from './play-3/data';
import * as four from './play-4/data';
import * as boss from './play-boss/data';

const asks: readonly Ask[] = [
    ...one.reports,
    two.excuse,
    ...two.papers,
    ...three.jobs,
    ...four.talks,
    ...boss.asks,
    boss.promise,
];

export const lines: readonly unknown[] = [
    one.film,
    one.doors,
    one.said,
    two.mutters,
    two.said,
    three.talks,
    three.guesses,
    three.said,
    three.jobs.map(({ wrong }) => wrong),
    four.calls,
    four.talks.map(({ says }) => says),
    four.said,
    boss.film,
    boss.asks.map(({ says }) => says),
    boss.said,
    asks.map(({ slips }) => slips),
];
export const built = asks.map(questionOf);
