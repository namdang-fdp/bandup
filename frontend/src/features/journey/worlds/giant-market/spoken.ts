/** Every line of this world that is said aloud. None that is only read, none with a mistake. */
import { builtOf, reactionsOf } from './kit/spoken';
import type { Task } from './kit/task';
import { film as film1 } from './play-1/film';
import { ALL as tasks1, said as said1 } from './play-1/talk';
import { ALL as tasks2, rounds, said as said2 } from './play-2/talk';
import { ALL as tasks3, said as said3, turnings } from './play-3/talk';
import { ALL as tasks4, said as said4 } from './play-4/talk';

const tasks: readonly Task[] = [...tasks1, ...tasks2, ...tasks3, ...tasks4];

export const lines = [
    film1,
    said1,
    said2,
    rounds,
    said3,
    turnings,
    said4,
    builtOf(tasks),
    reactionsOf(tasks),
];
