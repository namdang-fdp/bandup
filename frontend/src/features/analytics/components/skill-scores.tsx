'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
    IconTile,
    skillLooks,
    useExamText,
} from '@/components/exam/exam-labels';
import { Button } from '@/components/ui/button';
import type { Skill } from '@/lib/exam/exam-structure';
import { useGoalProgress } from '../hooks/use-analytics';

/** Speaking cannot be practised yet. */
const skills: Skill[] = ['LISTENING', 'READING', 'WRITING'];

/** The last score of each skill. Nothing before the first one, and NextPractice tells of errors. */
export function SkillScores() {
    const t = useTranslations('home');
    const goal = useTranslations('analytics.goal');
    const content = useTranslations('content');
    const { part } = useExamText();
    const known = useGoalProgress().query.data?.skills;
    if (!known?.some(({ points }) => points.length)) return null;
    return (
        <section aria-labelledby="skill-scores" className="enter grid gap-3">
            <div className="flex items-center justify-between gap-3">
                <h2 id="skill-scores" className="text-2xl">
                    {t('scores')}
                </h2>
                <Button variant="link" className="px-0" asChild>
                    <Link href="/progress">{t('progress')}</Link>
                </Button>
            </div>
            <ul className="grid gap-4 sm:grid-cols-3">
                {skills.map((skill) => {
                    const one = known.find((entry) => entry.skill === skill);
                    const score = one?.points.at(-1)?.score;
                    const weak = one?.weak;
                    return (
                        <li
                            key={skill}
                            className="bg-card flex items-center gap-4 rounded-3xl p-5 shadow-sm"
                        >
                            <IconTile {...skillLooks[skill]} />
                            <div className="min-w-0">
                                <h3 className="text-muted-foreground font-sans text-sm font-semibold">
                                    {content(`skill.${skill}`)}
                                </h3>
                                {score === undefined ? (
                                    <p className="font-bold">
                                        {goal('noScore')}
                                    </p>
                                ) : (
                                    <p className="font-heading text-3xl leading-tight font-extrabold tabular-nums">
                                        {score.toFixed(1)}
                                    </p>
                                )}
                                {weak?.status === 'FOUND' && weak.partCode && (
                                    <p className="text-muted-foreground text-sm font-semibold">
                                        {t('weak', {
                                            part: part(weak.partCode, false),
                                        })}
                                    </p>
                                )}
                            </div>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
