'use client';

import { CheckCheck, Hourglass, Timer } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ListState } from '@/components/list-state';
import { Segments } from '@/components/segments';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import type { StudyStats } from '../api/stats';
import { useStats } from '../hooks/use-stats';
import { useStudyTime } from '../hooks/use-study-time';
import { FocusChart, type FocusBar } from './focus-chart';
import { RoomGate } from './room-gate';

export const StatsPage = () => (
    <RoomGate>
        <Stats />
    </RoomGate>
);

function Stats() {
    const t = useTranslations('room.stats');
    const stats = useStats();
    return (
        <Workspace
            wide
            title={t('title')}
            description={t('text')}
            back={{ href: '/rooms', text: t('back') }}
        >
            <ListState query={stats}>
                {(data) => (
                    <div className="grid gap-6">
                        <Totals stats={data} />
                        <Over stats={data} />
                    </div>
                )}
            </ListState>
        </Workspace>
    );
}

function Totals({ stats }: { stats: StudyStats }) {
    const t = useTranslations('room.stats');
    const time = useStudyTime();
    const tiles = [
        { key: 'total', Icon: Timer, value: time(stats.totalSeconds) },
        { key: 'longest', Icon: Hourglass, value: time(stats.longestSeconds) },
        { key: 'tasks', Icon: CheckCheck, value: String(stats.tasksDone) },
    ] as const;
    return (
        <dl className="grid gap-4 sm:grid-cols-3">
            {tiles.map(({ key, Icon, value }) => (
                <Card key={key} className="enter gap-1 p-5">
                    <dt className="text-muted-foreground flex items-center gap-2 text-sm font-semibold">
                        <Icon aria-hidden className="size-4" />
                        {t(key)}
                    </dt>
                    <dd className="font-heading text-2xl font-extrabold">
                        {value}
                    </dd>
                </Card>
            ))}
        </dl>
    );
}

type Range = 'week' | 'month' | 'year';

function Over({ stats }: { stats: StudyStats }) {
    const t = useTranslations('room.stats');
    const [range, show] = useState<Range>('week');
    const time = useStudyTime();
    const bars = useBars(stats, range);
    const sum = bars.reduce((all, { seconds }) => all + seconds, 0);
    return (
        <Card className="enter">
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>
                    <h2 className="text-xl">{t('over')}</h2>
                </CardTitle>
                <Segments
                    label={t('range')}
                    value={range}
                    items={[
                        { value: 'week', text: t('week') },
                        { value: 'month', text: t('month') },
                        { value: 'year', text: t('year') },
                    ]}
                    onChange={show}
                />
            </CardHeader>
            <CardContent className="grid gap-4">
                <p className="text-muted-foreground font-semibold">
                    {sum ? t('sum', { time: time(sum) }) : t('nothing')}
                </p>
                <FocusChart
                    label={t(range === 'year' ? 'byMonth' : 'byDay')}
                    bars={bars}
                />
            </CardContent>
        </Card>
    );
}

/** Days and months of the calendar, which have no time zone. */
function useBars({ days, months }: StudyStats, range: Range): FocusBar[] {
    const locale = useLocale();
    const text = (at: string, format: Intl.DateTimeFormatOptions) =>
        new Date(`${at}T00:00:00Z`).toLocaleDateString(locale, {
            timeZone: 'UTC',
            ...format,
        });
    if (range === 'year')
        return months.map(({ month, seconds }) => ({
            seconds,
            tick: text(`${month}-01`, { month: 'numeric', year: '2-digit' }),
            name: text(`${month}-01`, { month: 'long', year: 'numeric' }),
        }));
    return (range === 'week' ? days.slice(-7) : days).map(
        ({ day, seconds }) => ({
            seconds,
            tick: text(
                day,
                range === 'week'
                    ? { weekday: 'short' }
                    : { day: 'numeric', month: 'numeric' },
            ),
            name: text(day, {
                weekday: 'long',
                day: 'numeric',
                month: 'numeric',
            }),
        }),
    );
}
