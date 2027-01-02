/** What is said aloud in this world, for the coordinator who makes the voices. */
import type { Question } from '../../street/logic/sentence';
import { toQuestion } from './kit/words';
import { puzzles, spoken as square } from './play-1/data/talk';

export const lines: readonly unknown[] = [square];
export const built: readonly Question[] =
    Object.values(puzzles).map(toQuestion);
