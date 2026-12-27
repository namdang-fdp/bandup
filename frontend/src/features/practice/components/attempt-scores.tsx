import { useTranslations } from 'next-intl';
import type { AttemptSummary } from '../api/attempts';
import { formatScore, rawScore, writingScore } from '../utils/marks';

/** The marks of an attempt in a list, one line for each skill. */
export function AttemptScores({
    attempt: { scores },
    detailed = false,
}: {
    attempt: Pick<AttemptSummary, 'scores'>;
    /** Shows the correct answers beside a scaled score too. */
    detailed?: boolean;
}) {
    const t = useTranslations('practice');
    const content = useTranslations('content');
    if (!scores.length) return t('notGraded');
    return scores.map((score) => {
        const marks = t('marks', { marks: rawScore(score) });
        // Points of a grade, not a number of questions.
        const written = ['WRITING', 'SPEAKING'].includes(score.skill);
        const scaled = written ? writingScore(score) : formatScore(score);
        return (
            <span key={score.skill} className="block">
                {scores.length > 1 && `${content(`skill.${score.skill}`)} `}
                {scaled ? `${scaled} ${t('estimate')}` : marks}
                {scaled && detailed && !written && (
                    <>
                        {' '}
                        <span className="text-muted-foreground font-semibold whitespace-nowrap">
                            {`· ${marks}`}
                        </span>
                    </>
                )}
            </span>
        );
    });
}
