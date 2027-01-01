/** After a lost round: three exercises of the lesson that belongs to it. */
import type { Exercise } from '../../../data/lesson';
import type { Text } from '../../../data/types';
import { lesson as first } from '../lesson-1';
import { lesson as second } from '../lesson-2';
import { lesson as third } from '../lesson-3';
import { lesson as fourth } from '../lesson-4';
import type { Round } from './talk';

const FROM: Record<Round, readonly [typeof first, readonly string[]]> = {
    1: [first, ['if1-1', 'if1-3', 'if1-5a']],
    2: [second, ['if2-1', 'if2-2', 'if2-5']],
    3: [third, ['if3-1', 'if3-4', 'if3-6']],
    4: [fourth, ['if4-2', 'if4-5', 'if4-6']],
};
/** One of several answers, or pieces in their order. */
export type Drill = { id: string; prompt: Text; why: string } & (
    | { kind: 'choose'; options: readonly string[]; right: readonly number[] }
    | {
          kind: 'order';
          pieces: readonly string[];
          orders: readonly (readonly string[])[];
      }
);

/** The pieces never lie in the right order, and always in the same one. */
const mixed = (pieces: readonly string[]) => [
    ...pieces.filter((_, i) => i % 2),
    ...pieces.filter((_, i) => i % 2 === 0).toReversed(),
];
function drillOf(exercise: Exercise): Drill {
    const { id, why } = exercise;
    switch (exercise.type) {
        case 'choice':
        case 'speak':
            return {
                id,
                why,
                kind: 'choose',
                prompt: exercise.prompt,
                options: exercise.options,
                right: [exercise.answer],
            };
        case 'match':
            return {
                id,
                why,
                kind: 'choose',
                prompt: { en: exercise.start, vi: exercise.ask?.vi ?? '' },
                options: exercise.options,
                right: exercise.answers.map((each) =>
                    exercise.options.indexOf(each),
                ),
            };
        case 'tiles':
            return {
                id,
                why,
                kind: 'order',
                prompt: exercise.prompt ?? { en: '', vi: '' },
                pieces: mixed(exercise.answer),
                orders: [exercise.answer, ...(exercise.also ?? [])],
            };
        default:
            throw new Error(`No practice for ${id}`);
    }
}
export const drills = (round: Round): readonly Drill[] => {
    const [lesson, ids] = FROM[round];
    return ids.map((id) =>
        drillOf(lesson.exercises.find((each) => each.id === id)!),
    );
};
