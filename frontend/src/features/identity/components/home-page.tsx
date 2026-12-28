'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Bu } from '@/components/bu';
import { Sticker } from '@/components/sticker';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { nextWelcome } from '@/lib/auth/profile';
import { takeReturn } from '@/lib/auth/social';
import { useAccount } from '@/lib/auth/use-account';
import { daysUntil, fromIsoDate } from '@/lib/dates';
import { Loading } from './session-gate';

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
    const { profile } = useAccount();
    const { displayName, targetExam, targetLevel } = profile;
    const router = useRouter();
    const isNew = !!nextWelcome(profile);
    useEffect(() => {
        const page = takeReturn();
        if (page) location.replace(page);
        else if (isNew) router.replace('/welcome');
    }, [isNew, router]);
    if (isNew) return <Loading />;
    return (
        <Workspace
            wide
            title={t('hello', { name: displayName })}
            description={
                !targetExam && (
                    <Link
                        href="/account/goal"
                        className="text-brand-text underline-offset-4 hover:underline"
                    >
                        {identity('setGoal')}
                    </Link>
                )
            }
            actions={
                <Button size="lg" asChild>
                    <Link href="/practice">{identity('practice')}</Link>
                </Button>
            }
        >
            {targetExam && (
                <Goal goal={`${targetExam} ${targetLevel ?? ''}`.trim()} />
            )}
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

/** What all of it is for, and how long there is left. It leads to where it can be changed. */
function Goal({ goal }: { goal: string }) {
    const t = useTranslations('home');
    const identity = useTranslations('identity');
    const date = fromIsoDate(useAccount().profile.examDate ?? '');
    const days = date ? daysUntil(date) : -1;
    return (
        <Link
            href="/account/goal"
            className="bg-primary text-primary-foreground focus-visible:ring-ring/50 -mt-3 flex max-w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl py-2 pr-5 pl-3 transition-transform duration-200 outline-none hover:-translate-y-0.5 focus-visible:ring-[3px] motion-reduce:transform-none sm:justify-self-start"
        >
            <Sticker name="target" className="size-10" />
            <span className="font-heading text-lg font-extrabold sm:text-2xl">
                {t('goal', { goal })}
            </span>
            {days >= 0 && (
                <span className="text-sm font-bold tabular-nums before:mr-3 before:border-l-2 before:border-current/40 sm:text-base">
                    {days ? identity('daysLeft', { days }) : t('examToday')}
                </span>
            )}
        </Link>
    );
}
