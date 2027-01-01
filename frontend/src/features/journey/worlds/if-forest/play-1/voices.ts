/** What is said aloud in chapter 1. */
import type { Line } from '../../../data/types';
import { voicesOf } from '../kit/ask';
import { film } from './film';
import { asks, calls, RULES, said } from './talk';

export const voices = [
    film,
    said,
    calls,
    Object.values(RULES).map((rule): Line => ({ who: 'lam', ...rule })),
    Object.values(asks).map(voicesOf),
];
