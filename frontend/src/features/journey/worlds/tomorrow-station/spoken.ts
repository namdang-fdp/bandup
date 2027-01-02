/** What is said aloud in this world, for the coordinator who makes the voices. */
import type { Lesson } from '../../data/lesson';
import type { Question } from '../../street/logic/sentence';
import { bu, toQuestion } from './kit/words';
import { lesson as first } from './lesson-1';
import { puzzles, spoken as square } from './play-1/data/talk';

/** The sentence a lesson opens with, what you listen to, and its words. */
const ofLesson = ({ lines: opening, exercises, words }: Lesson) => [
    opening,
    exercises.map(({ hear }) => hear),
    words.map(({ en, vi }) => bu(en, vi)),
];

export const lines: readonly unknown[] = [square, ofLesson(first)];
export const built: readonly Question[] =
    Object.values(puzzles).map(toQuestion);
