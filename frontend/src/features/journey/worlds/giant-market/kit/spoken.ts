/** What is said aloud in a chapter, for the voices. */
import type { Line } from '../../../data/types';
import { saidOf, type Task } from './task';

/** What Bu says once it is put together. What is chosen is only shown. */
export const builtOf = (tasks: readonly Task[]): Line[] =>
    tasks.flatMap((task) =>
        task.kind === 'say'
            ? [task.answer, ...(task.also ?? [])].map((answer) => ({
                  who: 'bu' as const,
                  en: saidOf(task, answer),
                  vi: task.meaning,
              }))
            : [],
    );
/** What people answer to it, wrong or right. */
export const reactionsOf = (tasks: readonly Task[]): (readonly Line[])[] =>
    tasks.flatMap((task) =>
        task.kind === 'say'
            ? [...task.slips.map(({ lines }) => lines), task.other.lines]
            : [
                  ...task.options.map(({ lines }) => lines ?? []),
                  task.other ?? [],
              ],
    );
