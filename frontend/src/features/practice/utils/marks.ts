import type { Score } from '../api/attempts';

/** At most two decimals, and none that say nothing. */
const plain = (value: number) => String(Number(value.toFixed(2)));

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
