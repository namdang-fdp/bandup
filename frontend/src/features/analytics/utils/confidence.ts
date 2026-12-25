import type { Analysis, Signal } from '../api/analytics';

/** What the learner said wins over the guess. Null when nobody knows. */
export const confidenceOf = ({ confirmed, inferred }: Signal) =>
    confirmed ?? inferred;

/** Whole percents, rounded down: 79.6% has not reached 80%. */
export const percent = (ratio: number) => Math.floor(ratio * 100 + 1e-6);

export function feelingsOf({ signals }: Analysis) {
    const count = (confidence: string, correct: boolean) =>
        signals.filter(
            (one) =>
                confidenceOf(one) === confidence && one.correct === correct,
        ).length;
    const all = {
        sureRight: count('SURE', true),
        sureWrong: count('SURE', false),
        unsureRight: count('UNSURE', true),
        unsureWrong: count('UNSURE', false),
    };
    const sure = all.sureRight + all.sureWrong;
    const known = sure + all.unsureRight + all.unsureWrong;
    return { ...all, sureRatio: known ? sure / known : null };
}

export const sureWrongOf = ({ signals }: Analysis) =>
    new Set(
        signals
            .filter((one) => confidenceOf(one) === 'SURE' && !one.correct)
            .map(({ questionId }) => questionId),
    );
