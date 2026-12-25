'use client';

import { Check, Flame, Moon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { ListState } from '@/components/list-state';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardAction,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { Habit, HabitDay } from '../api/habit';
import { useHabit } from '../hooks/use-habit';

/** Minutes of today, the streak and this week. Elsewhere than on the habit page it links there. */
export function TodayCard({ linked = false }: { linked?: boolean }) {
    const t = useTranslations('engagement.today');
    const habit = useTranslations('engagement');
    return (
        <Card className="enter">
            <CardHeader>
                <CardTitle>
                    <h2 className="text-2xl">{t('title')}</h2>
                </CardTitle>
                {linked && (
                    <CardAction>
                        <Button variant="link" className="px-0" asChild>
                            <Link href="/account/habit">{habit('title')}</Link>
                        </Button>
                    </CardAction>
                )}
            </CardHeader>
            <CardContent>
                <ListState query={useHabit()} rows={1}>
                    {(habit) => <Today habit={habit} />}
                </ListState>
            </CardContent>
        </Card>
    );
}

function Today({ habit }: { habit: Habit }) {
    const t = useTranslations('engagement.today');
    const { goalMinutes, minutesToday, streak, longestStreak, week } = habit;
    const learnedToday = week.some(
        ({ date, status }) => date === habit.today && status === 'LEARNED',
    );
    return (
        <div className="grid gap-6">
            <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
                <div className="flex items-center gap-4">
                    <Ring
                        share={goalMinutes ? minutesToday / goalMinutes : 0}
                    />
                    <p>
                        <span className="font-heading block text-3xl leading-tight font-extrabold tabular-nums">
                            {t('minutes', { minutes: minutesToday })}{' '}
                        </span>
                        {goalMinutes !== null && (
                            <span
                                className={cn(
                                    'text-sm font-semibold',
                                    habit.goalMet
                                        ? 'text-success'
                                        : 'text-muted-foreground',
                                )}
                            >
                                {habit.goalMet
                                    ? t('met')
                                    : t('of', { goal: goalMinutes })}
                            </span>
                        )}
                    </p>
                </div>
                {longestStreak > 0 && (
                    <div className="flex items-center gap-4">
                        <span className="bg-brand-soft text-brand-text grid size-16 shrink-0 place-items-center rounded-full">
                            <Flame aria-hidden className="size-8" />
                        </span>
                        <p>
                            <span className="font-heading block text-3xl leading-tight font-extrabold tabular-nums">
                                {t('streak', { days: streak })}{' '}
                            </span>
                            <span className="text-muted-foreground text-sm font-semibold">
                                {t('longest', { days: longestStreak })}
                            </span>
                        </p>
                    </div>
                )}
            </div>
            <ol
                aria-label={t('week')}
                className="grid max-w-md grid-cols-7 gap-1"
            >
                {week.map((day) => (
                    <Day
                        key={day.date}
                        day={day}
                        today={day.date === habit.today}
                    />
                ))}
            </ol>
            <p className="text-muted-foreground font-semibold">
                {streak === 0
                    ? t('none')
                    : !learnedToday
                      ? t('keep', { days: streak + 1 })
                      : week.some(({ status }) => status === 'RESTED')
                        ? t('rested')
                        : t('rest')}
            </p>
        </div>
    );
}

function Day({ day, today }: { day: HabitDay; today: boolean }) {
    const t = useTranslations('engagement.today');
    const locale = useLocale();
    const name = (weekday: 'short' | 'long') =>
        new Date(day.date).toLocaleDateString(locale, {
            weekday,
            timeZone: 'UTC',
        });
    const Icon = { LEARNED: Check, RESTED: Moon, MISSED: null, AHEAD: null }[
        day.status
    ];
    return (
        <li className="grid justify-items-center gap-1.5">
            <span
                aria-hidden
                className={cn(
                    'text-xs font-bold whitespace-nowrap',
                    today ? 'text-brand-text' : 'text-muted-foreground',
                )}
            >
                {name('short')}
            </span>
            <span
                aria-hidden
                className={cn(
                    'grid size-9 place-items-center rounded-full border-2 border-transparent',
                    day.status === 'LEARNED' &&
                        'bg-primary text-primary-foreground',
                    day.status === 'RESTED' && 'bg-brand-soft text-brand-text',
                    day.status === 'MISSED' && 'bg-muted',
                    day.status === 'AHEAD' && 'border-input border-dashed',
                    today && 'ring-ring ring-2 ring-offset-2',
                )}
            >
                {Icon && <Icon className="size-4" />}
            </span>
            <span className="sr-only">
                {`${name('long')}${today ? `, ${t('now')}` : ''}: ${t(`status.${day.status}`)}`}
            </span>
        </li>
    );
}

/** The words next to it say the same. */
function Ring({ share }: { share: number }) {
    return (
        <svg
            aria-hidden
            viewBox="0 0 36 36"
            className="size-16 shrink-0 -rotate-90"
            fill="none"
            strokeWidth="5"
        >
            <circle cx="18" cy="18" r="15" className="stroke-muted" />
            <circle
                cx="18"
                cy="18"
                r="15"
                pathLength="100"
                strokeDasharray={`${Math.min(share, 1) * 100} 100`}
                strokeLinecap={share > 0 ? 'round' : 'butt'}
                className={share >= 1 ? 'stroke-success' : 'stroke-primary'}
            />
        </svg>
    );
}
