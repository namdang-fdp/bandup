/** What is said aloud in this world, for the coordinator who makes the voices. The lessons are found without this. */
import type { Question } from '../../street/logic/sentence';
import { toQuestion } from './kit/words';
import { puzzles, spoken as square } from './play-1/data/talk';
import { spoken as joined } from './play-2/data/talk';

export const lines: readonly unknown[] = [square, joined];
export const built: readonly Question[] =
    Object.values(puzzles).map(toQuestion);
