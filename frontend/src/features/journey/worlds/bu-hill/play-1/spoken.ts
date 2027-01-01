import { film } from './data/film';
import { asks, items, notMine, said } from './data/talk';

/** What is said aloud in chapter 1. Nothing of it is only to be read, and nothing is wrong English. */
export const lines = [
    ...film.flatMap((shot) => shot.lines.map(({ line }) => line)),
    ...Object.values(said),
    ...Object.values(notMine),
    ...items.flatMap(({ habit, place }) => (habit ? [habit, place] : [place])),
];
export const built = asks;
