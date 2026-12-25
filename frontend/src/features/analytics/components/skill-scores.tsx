'use client';

import { TrendingDown, TrendingUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import { Tile, TileEmpty } from '@/components/tile';
import type { ExamCode, Skill } from '@/lib/exam/exam-structure';
import { cn } from '@/lib/utils';
import type { SkillProgress } from '../api/analytics';
import { useGoalProgress } from '../hooks/use-analytics';
import { skillColors } from '../utils/colors';
import { ScoreChart } from './score-chart';

const skills: Skill[] = ['LISTENING', 'READING', 'WRITING', 'SPEAKING'];

/** The last score of each skill, and how it got there. */
export function SkillScores() {
    const t = useTranslations('home');
    const progress = useTranslations('analytics.progress');
    const { exam, query } = useGoalProgress();
    return (
        <Tile
            sticker="chart"
            title={t('scores')}
            link={{ href: '/progress', text: t('progress') }}
        >
            <ListState query={query} rows={1}>
                {({ skills: known }) => {
                    const scored = known.filter(({ points }) => points.length);
                    if (!scored.length && !known.some(({ start }) => start))
                        return (
                            <TileEmpty
                                text={progress('emptyText')}
                                href="/placement"
                                action={t('placement')}
                            />
                        );
                    return (
                        <>
                            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 @lg:grid-cols-4">
                                {skills.map((skill) => (
                                    <Figure
                                        key={skill}
                                        exam={exam}
                                        skill={skill}
                                        progress={known.find(
                                            (one) => one.skill === skill,
                                        )}
                                    />
                                ))}
                            </dl>
                            {scored.length > 0 && (
                                <ScoreChart
                                    exam={exam}
                                    skills={scored}
                                    goal={
                                        known.find(({ readiness }) => readiness)
                                            ?.readiness?.score
                                    }
                                    className="flex-1"
                                />
                            )}
                        </>
                    );
                }}
            </ListState>
        </Tile>
    );
}

function Figure({
    exam,
    skill,
    progress,
}: {
    exam: ExamCode;
    skill: Skill;
    progress?: SkillProgress;
}) {
    const t = useTranslations('home');
    const goal = useTranslations('analytics.goal');
    const content = useTranslations('content');
    const [before, last] = progress?.points.slice(-2) ?? [];
    const now = last ?? before;
    // A score on the scale of the other exam says nothing here.
    const start =
        !now && progress?.start?.exam === exam ? progress.start : null;
    const score = now?.score ?? start?.score;
    const change = last ? last.score - before.score : 0;
    const Arrow = change > 0 ? TrendingUp : TrendingDown;
    return (
        <div>
            <dt className="text-muted-foreground flex items-center gap-2 text-sm font-semibold">
                <span
                    aria-hidden
                    className={cn(
                        'size-2.5 rounded-full bg-current',
                        skillColors[skill],
                    )}
                />
                {content(`skill.${skill}`)}
            </dt>
            <dd>
                {score === undefined ? (
                    <span className="font-bold">{goal('noScore')}</span>
                ) : (
                    <span className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-heading text-3xl leading-tight font-extrabold tabular-nums">
                            {score.toFixed(1)}
                        </span>
                        {change !== 0 && (
                            <span
                                className={cn(
                                    'flex items-center gap-1 text-sm font-bold tabular-nums',
                                    change > 0
                                        ? 'text-success'
                                        : 'text-warning',
                                )}
                            >
                                <Arrow aria-hidden className="size-4" />
                                {`${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(1)}`}
                            </span>
                        )}
                        {start && (
                            <span className="text-muted-foreground text-xs font-semibold">
                                {t('start')}
                            </span>
                        )}
                    </span>
                )}
            </dd>
        </div>
    );
}
