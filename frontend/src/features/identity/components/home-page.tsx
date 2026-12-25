'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Bu } from '@/components/bu';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { daysUntil, fromIsoDate } from '../utils/date';

/** Where the learner lands: what to do today, then how it is going. */
export function HomePage({
    tasks,
    today,
    children,
}: {
    /** Each may turn out empty. */
    tasks: ReactNode[];
    today: ReactNode;
    children: ReactNode;
}) {
    const t = useTranslations('home');
    const { displayName } = useAccount().profile;
    return (
        <Workspace
            title={t('hello', { name: displayName })}
            description={<GoalLine />}
            actions={<Bu className="size-24 max-sm:hidden" />}
        >
            <div className="grid items-start gap-6 lg:grid-cols-2">
                <Card className="enter">
                    <CardHeader>
                        <CardTitle>
                            <h2 className="text-2xl">{t('tasks')}</h2>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ul className="grid gap-5">
                            {tasks.map((task, index) => (
                                <li key={index} className="empty:hidden">
                                    {task}
                                </li>
                            ))}
                        </ul>
                    </CardContent>
                </Card>
                {today}
            </div>
            {children}
        </Workspace>
    );
}

function GoalLine() {
    const t = useTranslations('identity');
    const { targetExam, targetLevel, examDate } = useAccount().profile;
    if (!targetExam)
        return (
            <Link
                href="/account/goal"
                className="text-brand-text underline-offset-4 hover:underline"
            >
                {t('setGoal')}
            </Link>
        );
    const date = fromIsoDate(examDate ?? '');
    const days = date ? daysUntil(date) : -1;
    return [
        `${targetExam} ${targetLevel ?? ''}`.trim(),
        days > 0 && t('daysLeft', { days }),
        days === 0 && t('examToday'),
    ]
        .filter(Boolean)
        .join(' · ');
}
