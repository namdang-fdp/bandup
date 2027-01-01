/** Every line of this world that is said aloud. None that is only read, none with a mistake. */
import { builtOf, reactionsOf } from './kit/spoken';
import type { Task } from './kit/task';
import { film as film1 } from './play-1/film';
import { ALL as tasks1, said as said1 } from './play-1/talk';
import { ALL as tasks2, rounds, said as said2 } from './play-2/talk';

const tasks: readonly Task[] = [...tasks1, ...tasks2];

export const lines = [
    film1,
    said1,
    said2,
    rounds,
    builtOf(tasks),
    reactionsOf(tasks),
];
