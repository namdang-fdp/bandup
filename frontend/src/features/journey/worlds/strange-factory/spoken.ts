/** What is said aloud, for the one who makes the voices. Nothing that is only thought or read. */
import { questionOf, type Ask } from './kit/ask';
import * as one from './play-1/data';

const asks: readonly Ask[] = [...one.reports];

export const lines: readonly unknown[] = [
    one.film,
    one.doors,
    one.said,
    asks.map(({ slips }) => slips),
];
export const built = asks.map(questionOf);
