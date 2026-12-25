import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import type { Point } from '../api/analytics';
import { percent } from '../utils/confidence';

/** The scores of one skill, one after the other. Pointing at one reads it out above. */
export function ScoreLine({
    points,
    max,
    goal,
    color,
    label,
}: {
    points: Point[];
    max: number;
    /** The score to reach, as a dashed line. */
    goal?: number;
    /** A text colour, which the line and the dots take. */
    color: string;
    label: string;
}) {
    const t = useTranslations('analytics.progress');
    const text = useExamText();
    const [at, setAt] = useState<number>();
    const last = points.length - 1;
    // The filter may leave fewer points than there were.
    const shown = points[Math.min(at ?? last, last)];
    const x = (i: number) => (last ? (i / last) * 100 : 50);
    const y = (score: number) => 100 - (score / max) * 100;
    return (
        <div className="grid gap-3">
            <p className="flex flex-wrap items-baseline gap-x-2 font-semibold">
                <span className="font-heading text-4xl leading-none font-extrabold tabular-nums">
                    {shown.score.toFixed(1)}
                </span>
                <span className="text-muted-foreground text-sm">
                    {t('estimate', {
                        max,
                        date: text.date(shown.submittedAt),
                    })}
                </span>
            </p>
            <div
                aria-hidden
                className="relative mx-2 h-24 touch-pan-y"
                onPointerMove={({ currentTarget, clientX }) => {
                    const box = currentTarget.getBoundingClientRect();
                    const share = (clientX - box.left) / box.width;
                    setAt(
                        Math.min(last, Math.max(0, Math.round(share * last))),
                    );
                }}
                onPointerLeave={() => setAt(undefined)}
            >
                <div className="absolute inset-x-0 bottom-0 border-b" />
                {goal !== undefined && (
                    <div
                        className="border-muted-foreground/50 absolute inset-x-0 border-t border-dashed"
                        style={{ top: `${y(goal)}%` }}
                    >
                        <span className="text-muted-foreground absolute bottom-0.5 left-0 text-xs font-bold">
                            {t('goalLine', { score: goal.toFixed(1) })}
                        </span>
                    </div>
                )}
                <div className={color}>
                    <svg
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                        className="absolute inset-0 size-full overflow-visible"
                    >
                        <polyline
                            points={points
                                .map(({ score }, i) => `${x(i)},${y(score)}`)
                                .join(' ')}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                        />
                    </svg>
                    {points.map((point, i) => (
                        <span
                            key={point.attemptId}
                            className="ring-card absolute size-2.5 -translate-1/2 rounded-full bg-current ring-2 data-[on=true]:size-3.5"
                            data-on={point === shown}
                            style={{
                                left: `${x(i)}%`,
                                top: `${y(point.score)}%`,
                            }}
                        />
                    ))}
                </div>
            </div>
            <div
                aria-hidden
                className="text-muted-foreground flex justify-between text-xs font-semibold tabular-nums"
            >
                <span>{text.date(points[0].submittedAt)}</span>
                {last > 0 && <span>{text.date(points[last].submittedAt)}</span>}
            </div>
            <table className="sr-only">
                <caption>{label}</caption>
                <thead>
                    <tr>
                        <th scope="col">{t('date')}</th>
                        <th scope="col">{t('score')}</th>
                        <th scope="col">{t('sureShare')}</th>
                    </tr>
                </thead>
                <tbody>
                    {points.map((point) => (
                        <tr key={point.attemptId}>
                            <td>{text.date(point.submittedAt)}</td>
                            <td>{point.score.toFixed(1)}</td>
                            <td>
                                {point.sureRatio === null
                                    ? t('unknown')
                                    : `${percent(point.sureRatio)}%`}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
