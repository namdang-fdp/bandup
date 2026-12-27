'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import type { BusyHour } from '../api/admin';

const hoursOfDay = Array.from({ length: 24 }, (_, hour) => hour);
const weekdays = [1, 2, 3, 4, 5, 6, 7];

/** A week as a grid: a row per day, a square per hour, darker with more people. */
export function HourMap({ hours }: { hours: BusyHour[] }) {
    const t = useTranslations('admin.hours');
    const format = useFormatter();
    const counts = new Map(
        hours.map(({ weekday, hour, people }) => [
            `${weekday}-${hour}`,
            people,
        ]),
    );
    const most = hours.reduce((a, b) => (b.people > a.people ? b : a));
    const [at, point] = useState(most);
    // 4 January 2027 is a Monday.
    const dayName = (weekday: number, long: boolean) =>
        format.dateTime(new Date(Date.UTC(2027, 0, 3 + weekday, 5)), {
            weekday: long ? 'long' : 'short',
        });
    return (
        <div className="grid gap-4">
            <p aria-live="polite" className="font-semibold">
                <strong className="font-heading text-2xl">
                    {t('people', { count: at.people })}
                </strong>{' '}
                <span className="text-muted-foreground">
                    {t('when', {
                        day: dayName(at.weekday, true),
                        from: at.hour,
                        to: at.hour + 1,
                    })}
                    {at === most && ` · ${t('most')}`}
                </span>
            </p>
            <div className="relative overflow-x-auto pb-1">
                <table
                    className="w-full min-w-xl table-fixed border-separate border-spacing-0.5"
                    onPointerLeave={() => point(most)}
                >
                    <caption className="sr-only">{t('label')}</caption>
                    <colgroup>
                        <col className="w-14" />
                    </colgroup>
                    <tbody>
                        {weekdays.map((weekday) => (
                            <tr key={weekday}>
                                <th
                                    scope="row"
                                    className="text-muted-foreground text-left text-xs font-semibold whitespace-nowrap"
                                >
                                    {dayName(weekday, false)}
                                </th>
                                {hoursOfDay.map((hour) => {
                                    const people =
                                        counts.get(`${weekday}-${hour}`) ?? 0;
                                    return (
                                        <td
                                            key={hour}
                                            onPointerEnter={() =>
                                                point({ weekday, hour, people })
                                            }
                                            className="hover:outline-foreground h-7 rounded-sm outline-offset-1 hover:outline-2"
                                            style={{
                                                background: `color-mix(in oklch, var(--primary) ${Math.round((people / most.people) * 100)}%, var(--muted))`,
                                            }}
                                        >
                                            <span className="sr-only">
                                                {t('cell', { hour, people })}
                                            </span>
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                    <tfoot aria-hidden>
                        <tr>
                            <td />
                            {hoursOfDay.map((hour) => (
                                <td
                                    key={hour}
                                    className="text-muted-foreground text-center text-xs font-semibold tabular-nums"
                                >
                                    {hour % 3 ? '' : hour}
                                </td>
                            ))}
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    );
}
