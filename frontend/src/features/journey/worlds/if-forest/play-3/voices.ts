/** What is said aloud in chapter 3. */
import { voicesOf } from '../kit/ask';
import { clues, links, said, sorry } from './talk';

export const voices = [
    said,
    Object.values(clues).map(({ line }) => line),
    Object.values(sorry).map(voicesOf),
    Object.values(links).map(({ ask, result }) => [voicesOf(ask), result]),
];
