/** What is said aloud in this world, for the coordinator who makes the voices. The lessons are found without this. */
import type { Question } from '../../street/logic/sentence';
import { toQuestion } from './kit/words';
import { puzzles as first, spoken as square } from './play-1/data/talk';
import { spoken as joined } from './play-2/data/talk';
import { puzzles as third, spoken as morning } from './play-3/data/talk';
import { spoken as chase } from './play-4/data/talk';
import { spoken as tower } from './play-boss/data/talk';

export const lines: readonly unknown[] = [
    square,
    joined,
    morning,
    chase,
    tower,
];
export const built: readonly Question[] = [
    ...Object.values(first),
    ...Object.values(third),
].map(toQuestion);
