import type { AttemptResult, Score } from '../api/attempts';
import { stateOf } from './gradings';
import { isAnswered } from './questions';

export type Mark =
    'right' | 'wrong' | 'partly' | 'blank' | 'ungraded' | 'graded';

/** How each question went, by question id. */
export const marksOf = (result: AttemptResult) =>
    new Map<string, Mark>(
        result.sections
            .flatMap(({ groups }) => groups)
            .flatMap(({ questions }) => questions)
            .map(({ questionId, choices, text, correct, points, ...essay }) => [
                questionId,
                correct === null
                    ? stateOf(essay) === 'graded'
                        ? 'graded'
                        : 'ungraded'
                    : correct
                      ? 'right'
                      : points
                        ? 'partly'
                        : isAnswered({ choices, text: text ?? '' })
                          ? 'wrong'
                          : 'blank',
            ]),
    );

/** At most two decimals, and none that say nothing. */
export const plain = (value: number) => String(Number(value.toFixed(2)));

/** Correct answers: "7/10". */
export const rawScore = ({
    rawScore: raw,
    maxScore: max,
}: Pick<Score, 'rawScore' | 'maxScore'>) => `${plain(raw)}/${plain(max)}`;

/** "7.0/10" for VSTEP, a band like "6.5" for IELTS. Null when only a part was taken. */
export const formatScore = ({ scaledScore, scale }: Score) =>
    scaledScore === null
        ? null
        : scaledScore.toFixed(1) + (scale === 'VSTEP_10' ? '/10' : '');

/**
 * The marks of all skills together. What is missing is what was not right. Writing and
 * speaking are left out: their points are a grade, not a number of questions.
 */
export function totalOf({ scores }: AttemptResult) {
    const whole = scores.filter(
        ({ sectionId, skill }) =>
            !sectionId && skill !== 'WRITING' && skill !== 'SPEAKING',
    );
    const sum = (key: 'rawScore' | 'maxScore') =>
        whole.reduce((all, score) => all + score[key], 0);
    const right = sum('rawScore');
    const total = sum('maxScore');
    return { right: plain(right), total: plain(total), missed: total - right };
}

/** A grade of writing: on the scale of the exam, or the plain points when only a part was taken. */
export const writingScore = (score: Score) =>
    formatScore(score) ?? `${score.rawScore.toFixed(1)}/${score.maxScore}`;
