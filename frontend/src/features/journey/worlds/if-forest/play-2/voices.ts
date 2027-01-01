/** What is said aloud in chapter 2. Colonel only honks. */
import { voicesOf } from '../kit/ask';
import { asks, said, wishes } from './talk';

export const voices = [
    said.hello.filter(({ who }) => who !== 'colonel'),
    said.key,
    said.end,
    Object.values(wishes).map(({ wish, wrong }) => [wish, wrong]),
    Object.values(asks).map(voicesOf),
];
