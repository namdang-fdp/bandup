import type { AttemptResult, Grading, ResultQuestion } from '../api/attempts';

export type EssayState =
    | 'graded'
    | 'waiting'
    /** AI tried and could not; it can be asked again. */
    | 'failed'
    | 'ask'
    /** AI cannot grade this essay. */
    | 'refused'
    /** AI grades nothing at the moment. */
    | 'off'
    /** Something this version of the page does not know. */
    | 'unknown';

export const essaysOf = (result: AttemptResult): ResultQuestion[] =>
    result.sections
        .filter(({ skill }) => skill === 'WRITING')
        .flatMap(({ groups }) => groups)
        .flatMap(({ questions }) => questions);

export function stateOf({
    grading,
    gradingRefusal,
}: Pick<ResultQuestion, 'grading' | 'gradingRefusal'>): EssayState {
    if (grading?.status === 'SUCCEEDED')
        return grading.feedback && grading.score !== null
            ? 'graded'
            : 'unknown';
    if (grading?.status === 'QUEUED') return 'waiting';
    if (grading && grading.status !== 'FAILED') return 'unknown';
    if (gradingRefusal === 'GRADING_UNAVAILABLE') return 'off';
    if (gradingRefusal) return 'refused';
    return grading ? 'failed' : 'ask';
}

/** "6.0/10". */
export const formatGrade = ({
    score,
    maxScore,
}: Pick<Grading, 'score' | 'maxScore'>) =>
    `${(score ?? 0).toFixed(1)}/${maxScore}`;

/** After this long a grading takes longer than usual. */
export const usualWait = 60_000;

/**
 * Milliseconds until the result is worth asking for again. AI needs seconds, but a failing one is
 * tried again for up to two hours.
 */
export function pollAfter(result: AttemptResult | undefined, now: number) {
    const asked = result
        ? essaysOf(result)
              .filter((essay) => stateOf(essay) === 'waiting')
              .map(({ grading }) => Date.parse(grading!.requestedAt))
        : [];
    if (!asked.length) return false;
    const age = now - Math.max(...asked);
    return age < usualWait ? 3_000 : age < 600_000 ? 15_000 : 60_000;
}
