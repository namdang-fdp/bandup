/** Every line of this world that is said aloud. None that is only read, none with a mistake. */
import { builtOf, reactionsOf } from './kit/spoken';
import type { Task } from './kit/task';
import { film as film1 } from './play-1/film';
import { ALL as tasks1, said as said1 } from './play-1/talk';
import { ALL as tasks2, rounds, said as said2 } from './play-2/talk';
import { ALL as tasks3, said as said3, turnings } from './play-3/talk';
import { ALL as tasks4, said as said4 } from './play-4/talk';
import { film as film5 } from './play-boss/film';
import {
    opening,
    practice,
    REQUEST_VI,
    requests,
    said as said5,
    slots,
    turns,
} from './play-boss/talk';

const tasks: readonly Task[] = [
    ...tasks1,
    ...tasks2,
    ...tasks3,
    ...tasks4,
    ...Object.values(practice),
];

export const lines = [
    film1,
    said1,
    said2,
    rounds,
    said3,
    turnings,
    said4,
    film5,
    said5,
    turns.flatMap(({ wrong }) => wrong.map(({ lines: each }) => each ?? [])),
    requests.map(([, en]) => ({ who: 'bu', en, vi: REQUEST_VI })),
    // Your own letter, in all the ways you can build it
    opening,
    slots.flatMap(({ id, options }) =>
        options
            .filter(({ right }) => right)
            .map(({ text, meaning }) => ({
                who: 'bu',
                en: id === 'L4' ? `${text} Bu` : text,
                vi: id === 'L4' ? `${meaning} Bu` : meaning,
            })),
    ),
    builtOf(tasks),
    reactionsOf(tasks),
];
