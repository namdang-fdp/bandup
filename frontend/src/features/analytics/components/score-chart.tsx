'use client';

import { useTranslations } from 'next-intl';
import {
    Area,
    AreaChart,
    CartesianGrid,
    ReferenceLine,
    XAxis,
    YAxis,
} from 'recharts';
import { useExamText } from '@/components/exam/exam-labels';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import type { ExamCode, Skill } from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import type { Point, SkillProgress } from '../api/analytics';
import { skillColors, skillStrokes } from '../utils/colors';
import { percent } from '../utils/confidence';

type Scores = Pick<SkillProgress, 'skill' | 'points'>;
const dayMs = 864e5;

/** Scores over time. Pointing at the chart, or moving through it with the arrow keys, explains one. */
export function ScoreChart({
    exam,
    skills,
    goal,
    className,
}: {
    exam: ExamCode;
    /** Each has a score. */
    skills: Scores[];
    /** The score to reach. */
    goal?: number;
    className?: string;
}) {
    const t = useTranslations('analytics.progress');
    const content = useTranslations('content');
    const { date } = useExamText();
    const [max, step] = exam === 'VSTEP' ? [10, 2.5] : [9, 3];
    const name = (skill: Skill) => content(`skill.${skill}`);

    // One row for each time. A test of several skills gives several scores at once.
    const rows = new Map<
        number,
        { at: number } & Partial<Record<Skill, number>>
    >();
    for (const { skill, points } of skills)
        for (const { submittedAt, score } of points) {
            const at = Date.parse(submittedAt);
            rows.set(at, { ...(rows.get(at) ?? { at }), [skill]: score });
        }
    const data = [...rows.values()].sort((a, b) => a.at - b.at);
    const [first, last] = [data[0].at, data.at(-1)!.at];
    // A single score stands in the middle.
    const from = first === last ? first - dayMs : first;
    const to = first === last ? last + dayMs : last;
    const day = (at: number) => date(new Date(at).toISOString());
    const ticks = [
        ...new Map(
            (first === last
                ? [first]
                : [0, 1, 2, 3].map((i) => from + ((to - from) * i) / 3)
            ).map((at) => [day(at), at]),
        ).values(),
    ];
    const alone = skills.length === 1;

    return (
        <div className={cn('relative min-h-52', className)}>
            <ChartContainer className="absolute inset-0 aspect-auto size-full">
                <AreaChart
                    data={data}
                    margin={{ top: 12, right: 14, bottom: 0, left: 0 }}
                    aria-label={skills
                        .map(({ skill }) => t('table', { skill: name(skill) }))
                        .join(', ')}
                >
                    <CartesianGrid vertical={false} />
                    <XAxis
                        dataKey="at"
                        type="number"
                        scale="time"
                        domain={[from, to]}
                        ticks={ticks}
                        tickFormatter={day}
                        tickLine={false}
                        axisLine={false}
                        tickMargin={10}
                        padding={{ left: 14, right: 14 }}
                    />
                    <YAxis
                        width={34}
                        domain={[0, max]}
                        ticks={Array.from(
                            { length: max / step + 1 },
                            (_, i) => i * step,
                        )}
                        tickLine={false}
                        axisLine={false}
                    />
                    <ChartTooltip
                        cursor={{
                            stroke: 'var(--ring)',
                            strokeWidth: 2,
                            strokeDasharray: '4 4',
                        }}
                        content={({ active, payload }) => {
                            const at = payload?.[0]?.payload?.at as
                                number | undefined;
                            if (!active || at === undefined) return null;
                            return (
                                <Explanation
                                    title={day(at)}
                                    skills={skills}
                                    at={at}
                                    goal={goal}
                                />
                            );
                        }}
                    />
                    {goal !== undefined && (
                        <ReferenceLine
                            y={goal}
                            stroke="var(--primary)"
                            strokeDasharray="6 5"
                            strokeWidth={2}
                            label={{
                                value: t('goalLine', {
                                    score: goal.toFixed(1),
                                }),
                                position: 'insideBottomLeft',
                                className:
                                    'fill-brand-text text-xs font-extrabold',
                            }}
                        />
                    )}
                    {skills.map(({ skill }) => (
                        <Area
                            key={skill}
                            dataKey={skill}
                            name={name(skill)}
                            type="monotone"
                            connectNulls
                            stroke={skillStrokes[skill]}
                            strokeWidth={2.5}
                            // Its colour is too close to that of listening for some eyes.
                            strokeDasharray={
                                skill === 'SPEAKING' ? '7 4' : undefined
                            }
                            fill={skillStrokes[skill]}
                            fillOpacity={alone ? 0.1 : 0}
                            dot={{
                                r: 4.5,
                                fill: skillStrokes[skill],
                                fillOpacity: 1,
                                stroke: 'var(--card)',
                                strokeWidth: 2,
                                strokeDasharray: 'none',
                            }}
                            activeDot={{
                                r: 7,
                                stroke: 'var(--card)',
                                strokeWidth: 3,
                            }}
                            animationDuration={1100}
                            animationEasing="ease-out"
                        />
                    ))}
                </AreaChart>
            </ChartContainer>
            {skills.map(({ skill, points }) => (
                <ScoreTable
                    key={skill}
                    label={t('table', { skill: name(skill) })}
                    points={points}
                />
            ))}
        </div>
    );
}

/** What each score of one moment means: against the one before it and against the goal. */
function Explanation({
    title,
    skills,
    at,
    goal,
}: {
    title: string;
    skills: Scores[];
    at: number;
    goal?: number;
}) {
    const t = useTranslations('analytics.progress.tip');
    const content = useTranslations('content');
    return (
        <div className="bg-popover grid gap-3 rounded-2xl border px-4 py-3 text-sm shadow-lg">
            <p className="text-muted-foreground font-semibold">{title}</p>
            {skills.map(({ skill, points }) => {
                const i = points.findIndex(
                    ({ submittedAt }) => Date.parse(submittedAt) === at,
                );
                if (i < 0) return null;
                const { score } = points[i];
                const change = i ? score - points[i - 1].score : undefined;
                const by = Math.abs(change ?? 0).toFixed(1);
                return (
                    <div key={skill} className="grid gap-0.5">
                        <p className="flex items-center gap-2 font-bold">
                            <span
                                className={cn(
                                    'size-2.5 rounded-full bg-current',
                                    skillColors[skill],
                                )}
                            />
                            {content(`skill.${skill}`)}
                            <span className="font-heading ml-auto pl-6 text-lg leading-none font-extrabold tabular-nums">
                                {score.toFixed(1)}
                            </span>
                        </p>
                        {change !== undefined && (
                            <p className="text-muted-foreground">
                                {change > 0
                                    ? t('up', { by })
                                    : change < 0
                                      ? t('down', { by })
                                      : t('same')}
                            </p>
                        )}
                        {goal !== undefined && (
                            <p className="text-muted-foreground">
                                {score >= goal
                                    ? t('reached')
                                    : t('short', {
                                          by: (goal - score).toFixed(1),
                                      })}
                            </p>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

function ScoreTable({ label, points }: { label: string; points: Point[] }) {
    const t = useTranslations('analytics.progress');
    const { date } = useExamText();
    return (
        // Around the table: Firefox draws the caption of a table outside the clipped box.
        <div className="sr-only">
            <table>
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
                            <td>{date(point.submittedAt)}</td>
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
