/** What is said aloud, for the one who makes the voices. Nothing that is only thought or read. */
import { questionOf, type Ask } from './kit/ask';
import * as one from './play-1/data';
import * as two from './play-2/data';
import * as three from './play-3/data';
import * as four from './play-4/data';

const asks: readonly Ask[] = [
    ...one.reports,
    two.excuse,
    ...two.papers,
    ...three.jobs,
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
    asks.map(({ slips }) => slips),
];
export const built = asks.map(questionOf);
