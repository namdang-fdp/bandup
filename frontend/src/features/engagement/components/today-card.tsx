'use client';

import { Check, Moon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ListState } from '@/components/list-state';
import { Sticker } from '@/components/sticker';
import { Tile } from '@/components/tile';
import { cn } from '@/lib/utils';
import type { Habit, HabitDay } from '../api/habit';
import { useHabit } from '../hooks/use-habit';

/** Minutes of today, the streak and this week. Elsewhere than on the habit page it links there. */
export function TodayCard({ linked = false }: { linked?: boolean }) {
    const t = useTranslations('engagement.today');
    const habit = useTranslations('engagement');
    return (
        <Tile
            sticker="calendar"
            title={t('title')}
            link={
                linked
                    ? { href: '/account/habit', text: habit('title') }
                    : undefined
            }
        >
            <ListState query={useHabit()} rows={1}>
                {(habit) => <Today habit={habit} />}
            </ListState>
        </Tile>
    );
}

function Today({ habit }: { habit: Habit }) {
    const t = useTranslations('engagement.today');
    const { goalMinutes, minutesToday, streak, longestStreak, week } = habit;
    const learnedToday = week.some(
        ({ date, status }) => date === habit.today && status === 'LEARNED',
    );
    return (
        <div className="@container grid flex-1 content-between gap-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-4 @[17rem]:gap-x-4">
                <Ring share={goalMinutes ? minutesToday / goalMinutes : 0}>
                    <Sticker
                        name="flame"
                        // It burns once there is something learned today.
                        className={cn(
                            'size-12 origin-bottom @[17rem]:size-14',
                            learnedToday
                                ? 'motion-safe:animate-flame'
                                : 'opacity-50 grayscale',
                        )}
                    />
                </Ring>
                <div className="grid gap-2">
                    {longestStreak > 0 && (
                        <p>
                            <span className="font-heading block text-xl leading-tight font-extrabold tabular-nums @[17rem]:text-2xl">
                                {t('streak', { days: streak })}{' '}
                            </span>
                            <span className="text-muted-foreground text-sm font-semibold">
                                {t('longest', { days: longestStreak })}
                            </span>
                        </p>
                    )}
                    <p className="text-lg font-bold tabular-nums">
                        {t('minutes', { minutes: minutesToday })}{' '}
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
            </div>
            <ol
                aria-label={t('week')}
                className="grid w-full max-w-md grid-cols-7"
            >
                {week.map((day, i) => (
                    <Day
                        key={day.date}
                        day={day}
                        today={day.date === habit.today}
                        joined={kept(day) && !!week[i + 1] && kept(week[i + 1])}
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

/** Whether the streak goes through this day. */
const kept = ({ status }: HabitDay) =>
    status === 'LEARNED' || status === 'RESTED';

function Day({
    day,
    today,
    joined,
}: {
    day: HabitDay;
    today: boolean;
    /** The streak goes on to the next day. */
    joined: boolean;
}) {
    const t = useTranslations('engagement.today');
    const locale = useLocale();
    const name = (weekday: 'narrow' | 'long') =>
        new Date(day.date).toLocaleDateString(locale, {
            weekday,
            timeZone: 'UTC',
        });
    const Icon = { LEARNED: Check, RESTED: Moon, MISSED: null, AHEAD: null }[
        day.status
    ];
    return (
        <li className="relative isolate grid justify-items-center gap-2">
            {joined && (
                <span
                    aria-hidden
                    className="bg-brand absolute bottom-3 left-1/2 -z-10 h-3 w-full"
                />
            )}
            <span
                aria-hidden
                className={cn(
                    'text-xs font-bold whitespace-nowrap',
                    today ? 'text-brand-text' : 'text-muted-foreground',
                )}
            >
                {name('narrow')}
            </span>
            <span
                aria-hidden
                className={cn(
                    'relative grid size-8 place-items-center rounded-full border-2 border-transparent @[17rem]:size-9',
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

/** The minutes of today around the flame of the streak. The words next to it say the same. */
function Ring({ share, children }: { share: number; children: ReactNode }) {
    return (
        <div className="relative grid size-24 shrink-0 place-items-center @[17rem]:size-28">
            <svg
                aria-hidden
                viewBox="0 0 36 36"
                className="absolute inset-0 -rotate-90"
                fill="none"
                strokeWidth="3.5"
            >
                <circle cx="18" cy="18" r="16" className="stroke-muted" />
                {share > 0 && (
                    <circle
                        cx="18"
                        cy="18"
                        r="16"
                        pathLength="100"
                        strokeDasharray={`${Math.min(share, 1) * 100} 100`}
                        strokeLinecap="round"
                        className={cn(
                            'motion-safe:animate-ring',
                            share >= 1 ? 'stroke-success' : 'stroke-primary',
                        )}
                    />
                )}
            </svg>
            {children}
        </div>
    );
}
