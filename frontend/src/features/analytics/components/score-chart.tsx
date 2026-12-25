import { useTranslations } from 'next-intl';
import { useExamText } from '@/components/exam/exam-labels';
import type { ExamCode } from '@/lib/exam/exam-structure';
import type { SkillProgress } from '../api/analytics';
import { skillColors } from '../utils/colors';

/** The scores of all skills over time. The figures next to it say the last ones in words. */
export function ScoreChart({
    exam,
    skills,
}: {
    exam: ExamCode;
    /** At least one of them has a score. */
    skills: SkillProgress[];
}) {
    const t = useTranslations('analytics.progress');
    const { date } = useExamText();
    const [max, step] = exam === 'VSTEP' ? [10, 2.5] : [9, 3];
    const times = skills
        .flatMap(({ points }) => points)
        .map(({ submittedAt }) => Date.parse(submittedAt));
    const first = Math.min(...times);
    const last = Math.max(...times);
    const x = (at: string) =>
        last > first ? ((Date.parse(at) - first) / (last - first)) * 100 : 50;
    const y = (score: number) => 100 - (score / max) * 100;
    const goal = skills.find(({ readiness }) => readiness)?.readiness?.score;
    return (
        <div aria-hidden className="flex flex-1 flex-col gap-2 pt-2">
            <div className="relative mr-2 ml-8 min-h-44 flex-1">
                {Array.from({ length: max / step + 1 }, (_, i) => i * step).map(
                    (tick) => (
                        <div
                            key={tick}
                            className="absolute inset-x-0 border-t"
                            style={{ top: `${y(tick)}%` }}
                        >
                            <span className="text-muted-foreground absolute -left-8 -translate-y-1/2 text-xs font-semibold tabular-nums">
                                {tick}
                            </span>
                        </div>
                    ),
                )}
                {goal !== undefined && (
                    <div
                        className="border-brand-text/60 absolute inset-x-0 border-t-2 border-dashed"
                        style={{ top: `${y(goal)}%` }}
                    >
                        <span className="text-brand-text absolute bottom-0.5 left-1 text-xs font-bold">
                            {t('goalLine', { score: goal.toFixed(1) })}
                        </span>
                    </div>
                )}
                {skills.map(({ skill, points }) => (
                    <div key={skill} className={skillColors[skill]}>
                        <svg
                            viewBox="0 0 100 100"
                            preserveAspectRatio="none"
                            className="absolute inset-0 size-full overflow-visible"
                        >
                            <polyline
                                points={points
                                    .map(
                                        ({ submittedAt, score }) =>
                                            `${x(submittedAt)},${y(score)}`,
                                    )
                                    .join(' ')}
                                fill="none"
                                stroke="currentColor"
                                strokeWidth={2.5}
                                strokeLinejoin="round"
                                vectorEffect="non-scaling-stroke"
                            />
                        </svg>
                        {points.map(({ attemptId, submittedAt, score }) => (
                            <span
                                key={attemptId}
                                title={`${score.toFixed(1)} · ${date(submittedAt)}`}
                                className="ring-card absolute size-2.5 -translate-1/2 rounded-full bg-current ring-2"
                                style={{
                                    left: `${x(submittedAt)}%`,
                                    top: `${y(score)}%`,
                                }}
                            />
                        ))}
                    </div>
                ))}
            </div>
            <div className="text-muted-foreground mr-2 ml-8 flex justify-between text-xs font-semibold tabular-nums">
                <span>{date(new Date(first).toISOString())}</span>
                {last > first && (
                    <span>{date(new Date(last).toISOString())}</span>
                )}
            </div>
        </div>
    );
}
