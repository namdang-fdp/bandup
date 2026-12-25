'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useAccount } from '@/lib/auth/use-account';
import { fromIsoDate } from '../utils/date';
import { GoalDialog } from './goal-dialog';

/** Shows the goal. Changing it takes a click more, for it is chosen once and rarely after that. */
export function GoalCard() {
    const t = useTranslations('identity');
    const locale = useLocale();
    const { profile } = useAccount();
    const [open, setOpen] = useState(false);
    const { targetExam, targetLevel } = profile;
    const date = fromIsoDate(profile.examDate ?? '');
    // Rounded: a day is an hour shorter or longer where the clock changes.
    const days =
        date &&
        Math.round((date.getTime() - new Date().setHours(0, 0, 0, 0)) / 864e5);
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-2xl">{t('studyGoal')}</h2>
                </CardTitle>
                <CardDescription>{t('studyGoalText')}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
                {targetExam ? (
                    <dl className="grid gap-4">
                        <div>
                            <dt className="text-muted-foreground text-sm font-semibold">
                                {t(
                                    targetExam === 'IELTS'
                                        ? 'targetBand'
                                        : 'targetLevel',
                                )}
                            </dt>
                            <dd className="font-heading text-3xl font-extrabold">
                                {targetExam} {targetLevel}
                            </dd>
                        </div>
                        {date && days !== undefined && (
                            <div>
                                <dt className="text-muted-foreground text-sm font-semibold">
                                    {t('examDay')}
                                </dt>
                                <dd className="text-lg font-bold">
                                    {date.toLocaleDateString(locale, {
                                        dateStyle: 'long',
                                    })}
                                    {days >= 0 && (
                                        <span className="text-brand-text">
                                            {` · ${days ? t('daysLeft', { days }) : t('examToday')}`}
                                        </span>
                                    )}
                                </dd>
                            </div>
                        )}
                    </dl>
                ) : (
                    <p className="font-semibold">{t('noGoal')}</p>
                )}
                <Button
                    type="button"
                    variant={targetExam ? 'outline' : 'default'}
                    className="justify-self-start"
                    onClick={() => setOpen(true)}
                >
                    {t(targetExam ? 'changeGoal' : 'setGoal')}
                </Button>
            </CardContent>
            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent closeLabel={t('close')}>
                    <GoalDialog onDone={() => setOpen(false)} />
                </DialogContent>
            </Dialog>
        </Card>
    );
}
