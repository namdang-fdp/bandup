/** What is said aloud by the boss and about it. Sentences that do not go on are only to be read. */
import type { Line } from '../../../data/types';
import { voicesOf } from '../kit/ask';
import { climbs, dangers, regret, said, topics } from './talk';

export const voices = [
    said,
    dangers.map(({ line }) => line),
    climbs.map(voicesOf),
    voicesOf(regret),
    Object.values(topics).map(({ parts }) =>
        parts.map(({ right }): Line => ({ who: 'bu', ...right })),
    ),
];
