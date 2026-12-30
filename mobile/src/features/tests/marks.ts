import { stateOf } from '../../../../frontend/src/features/practice/utils/gradings';
import type { AttemptResult, ResultQuestion, Score } from './api';
import { isAnswered } from './questions';

export type Mark =
    'right' | 'wrong' | 'partly' | 'blank' | 'ungraded' | 'graded';

export const resultsOf = (result: AttemptResult) =>
    result.sections
        .flatMap(({ groups }) => groups)
        .flatMap(({ questions }) => questions);

/** How a question went. */
export function markOf(question: ResultQuestion): Mark {
    const { choices, text, correct, points } = question;
    if (correct === null)
        return stateOf(question) === 'graded' ? 'graded' : 'ungraded';
    if (correct) return 'right';
    if (points) return 'partly';
    return isAnswered({ choices, text }) ? 'wrong' : 'blank';
}

/** Worth another look. */
export const isMissed = (mark?: Mark) =>
    mark === 'wrong' || mark === 'partly' || mark === 'blank';

/** At most two decimals, and none that say nothing. */
export const plain = (value: number) => String(Number(value.toFixed(2)));

/** "7.0/10" for VSTEP, a band like "6.5" for IELTS. Null when only a part was taken. */
export const formatScore = ({ scaledScore, scale }: Score) =>
    scaledScore === null
        ? null
        : scaledScore.toFixed(1) + (scale === 'VSTEP_10' ? '/10' : '');

/** The scores of whole skills. Those of single parts are left out. */
export const skillScores = (scores: Score[]) =>
    scores.filter(({ sectionId }) => !sectionId);

/** Right answers of all skills together. The points of writing are a grade, not a number of them. */
export function totalOf(scores: Score[]) {
    const whole = skillScores(scores).filter(
        ({ skill }) => skill === 'LISTENING' || skill === 'READING',
    );
    const sum = (key: 'rawScore' | 'maxScore') =>
        whole.reduce((all, score) => all + score[key], 0);
    return { right: sum('rawScore'), total: sum('maxScore') };
}

/** "7/10" right, "6.5/10" of writing. */
export const scoreText = (score: Score) =>
    formatScore(score) ??
    (score.skill === 'WRITING'
        ? `${score.rawScore.toFixed(1)}/${plain(score.maxScore)}`
        : `${plain(score.rawScore)}/${plain(score.maxScore)}`);
