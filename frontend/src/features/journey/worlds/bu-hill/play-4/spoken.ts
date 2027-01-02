import { asks, doors, forks, road, said } from './data/talk';

/** What is said aloud in chapter 4. The towels are only read. */
export const lines = [
    ...Object.values(said),
    ...Object.values(doors).flatMap(({ question, hm }) => [question, hm]),
    ...road.map(({ question }) => question),
    ...forks.map(({ call }) => call),
];
export const built = asks;
