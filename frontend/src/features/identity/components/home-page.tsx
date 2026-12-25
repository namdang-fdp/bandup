'use client';

import { CalendarDays } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Bu } from '@/components/bu';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { daysUntil, fromIsoDate } from '../utils/date';

/**
 * Where the learner lands: how it is going and what to do next, at a glance. The grid follows its
 * own width, as the sidebar takes more or less of the window.
 */
export function HomePage({
    scores,
    tasks,
    today,
    weak,
    league,
    attempts,
    achievements,
    children,
}: Record<
    'scores' | 'today' | 'weak' | 'league' | 'attempts' | 'achievements',
    ReactNode
> & {
    /** Each may turn out empty. */
    tasks: ReactNode[];
    children?: ReactNode;
}) {
    const t = useTranslations('home');
    const identity = useTranslations('identity');
    const { displayName, targetExam, targetLevel } = useAccount().profile;
    return (
        <Workspace
            wide
            title={t('hello', { name: displayName })}
            description={
                targetExam ? (
                    t('goal', {
                        goal: `${targetExam} ${targetLevel ?? ''}`.trim(),
                    })
                ) : (
                    <Link
                        href="/account/goal"
                        className="text-brand-text underline-offset-4 hover:underline"
                    >
                        {identity('setGoal')}
                    </Link>
                )
            }
            actions={
                <>
                    <Countdown />
                    <Button asChild>
                        <Link href="/practice">{identity('practice')}</Link>
                    </Button>
                </>
            }
        >
            <div className="@container">
                <div className="grid grid-cols-[minmax(0,1fr)] gap-5 @2xl:grid-cols-2 @4xl:grid-cols-6">
                    <div className="@container @2xl:col-span-2 @4xl:col-span-4">
                        {scores}
                    </div>
                    <Card className="enter bg-brand gap-5 border-transparent p-5 md:p-6 @max-2xl:order-first @2xl:col-span-2">
                        <h2 className="text-xl">{t('tasks')}</h2>
                        <ul className="grid gap-3">
                            {tasks.map((task, index) => (
                                <li key={index} className="empty:hidden">
                                    {task}
                                </li>
                            ))}
                        </ul>
                        <Bu className="mt-auto ml-auto size-24 @max-2xl:hidden" />
                    </Card>
                    <div className="@4xl:col-span-2">{today}</div>
                    <div className="@4xl:col-span-2">{achievements}</div>
                    <div className="@4xl:col-span-2">{league}</div>
                    <div className="@4xl:col-span-2">{weak}</div>
                    <div className="@2xl:col-span-2 @4xl:col-span-4">
                        {attempts}
                    </div>
                </div>
            </div>
            {children}
        </Workspace>
    );
}

function Countdown() {
    const t = useTranslations('identity');
    const home = useTranslations('home');
    const date = fromIsoDate(useAccount().profile.examDate ?? '');
    const days = date ? daysUntil(date) : -1;
    if (days < 0) return null;
    return (
        <p className="bg-brand-soft text-brand-text flex h-11 items-center gap-2 rounded-full px-4 font-extrabold tabular-nums">
            <CalendarDays aria-hidden className="size-5" />
            {days ? t('daysLeft', { days }) : home('examToday')}
        </p>
    );
}
