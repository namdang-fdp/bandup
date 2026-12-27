'use client';

import { useNow, useTranslations } from 'next-intl';
import Link from 'next/link';
import { ListState } from '@/components/list-state';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Workspace } from '@/components/workspace';
import { cn } from '@/lib/utils';
import type { Days } from '../api/admin';
import {
    useBusyHours,
    useFunnel,
    useOnline,
    usePageUse,
    useRetention,
    useRouteUse,
    useTrafficDays,
} from '../hooks/use-admin-data';
import { useFormats } from '../utils/format';
import { usePageName } from '../utils/pages';
import { DayChart } from './day-chart';
import { FunnelSteps } from './funnel-steps';
import { HourMap } from './hour-map';
import { Bento, Figure, Nothing, Panel } from './panel';
import { RangeSegments, useRange } from './range-segments';

/** Who comes, when, for what, and whether the site keeps up. */
export function TrafficPage() {
    const t = useTranslations('admin.traffic');
    const { days, ...range } = useRange();
    return (
        <Workspace
            wide
            title={t('title')}
            actions={<RangeSegments {...range} />}
        >
            <Bento>
                <Now />
                <People days={days} />
                <Hours />
                <Joined days={days} />
                <Return />
                <Pages days={days} />
                <Calls days={days} />
                <Routes days={days} />
            </Bento>
        </Workspace>
    );
}

function Now() {
    const t = useTranslations('admin.traffic');
    const { ago } = useFormats();
    const now = useNow({ updateInterval: 20_000 });
    const page = usePageName();
    const online = useOnline();
    return (
        <Panel title={t('now')} span={2}>
            <ListState query={online} rows={1}>
                {({ online: count, people }) => (
                    <>
                        <Figure value={count} text={t('nowText')} />
                        <ul className="grid max-h-72 divide-y overflow-y-auto">
                            {people.map(({ userId, name, page: at, since }) => (
                                <li key={userId} className="py-2 first:pt-0">
                                    <Link
                                        href={`/admin/users/${userId}`}
                                        className="font-bold underline-offset-4 hover:underline"
                                    >
                                        {name}
                                    </Link>
                                    <p className="text-muted-foreground font-medium">
                                        {page(at)} · {ago(since, now)}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </ListState>
        </Panel>
    );
}

function People({ days }: { days: Days }) {
    const t = useTranslations('admin.traffic');
    const { number, short } = useFormats();
    const traffic = useTrafficDays(days);
    return (
        <Panel title={t('people')} hint={t('peopleHint')} span={4}>
            <ListState query={traffic} rows={1}>
                {(rows) => (
                    <DayChart
                        label={t('people')}
                        data={rows}
                        as="area"
                        format={number}
                        axis={short}
                        height="h-64"
                        series={[
                            {
                                key: 'people',
                                name: t('visitors'),
                                color: 'var(--chart-1)',
                            },
                            {
                                key: 'joined',
                                name: t('joined'),
                                color: 'var(--chart-2)',
                            },
                        ]}
                    />
                )}
            </ListState>
        </Panel>
    );
}

function Hours() {
    const t = useTranslations('admin.traffic');
    const hours = useBusyHours();
    return (
        <Panel title={t('hours')} hint={t('hoursHint')} span={4}>
            <ListState query={hours} rows={1}>
                {(rows) =>
                    rows.length ? (
                        <HourMap hours={rows} />
                    ) : (
                        <Nothing>{t('noVisits')}</Nothing>
                    )
                }
            </ListState>
        </Panel>
    );
}

function Joined({ days }: { days: Days }) {
    const t = useTranslations('admin.traffic');
    const funnel = useFunnel(days);
    return (
        <Panel title={t('funnel')} hint={t('funnelHint')} span={2}>
            <ListState query={funnel} rows={1}>
                {(steps) =>
                    steps.joined ? (
                        <FunnelSteps {...steps} />
                    ) : (
                        <Nothing>{t('noJoined')}</Nothing>
                    )
                }
            </ListState>
        </Panel>
    );
}

/** One line per week of joining. The darker, the more of them came back. */
function Return() {
    const t = useTranslations('admin.traffic');
    const { day, percent } = useFormats();
    const retention = useRetention();
    return (
        <Panel title={t('return')} hint={t('returnHint')} span={3}>
            <ListState query={retention} rows={1}>
                {(all) => {
                    const weeks = all.filter(({ joined }) => joined);
                    const longest = Math.max(
                        0,
                        ...weeks.map(({ back }) => back.length),
                    );
                    return weeks.length ? (
                        <Table className="text-center">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>{t('week')}</TableHead>
                                    <TableHead className="text-right">
                                        {t('joinedShort')}
                                    </TableHead>
                                    {Array.from({ length: longest }, (_, i) => (
                                        <TableHead
                                            key={i}
                                            className="text-center"
                                        >
                                            {i
                                                ? t('after', { count: i })
                                                : t('first')}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {weeks.map(({ week, joined, back }) => (
                                    <TableRow key={week}>
                                        <TableCell className="text-left font-semibold">
                                            {day(week)}
                                        </TableCell>
                                        <TableCell className="text-right font-bold tabular-nums">
                                            {joined}
                                        </TableCell>
                                        {Array.from(
                                            { length: longest },
                                            (_, i) => (
                                                <TableCell
                                                    key={i}
                                                    className="p-0.5"
                                                >
                                                    {back[i] !== undefined && (
                                                        <span
                                                            title={t('came', {
                                                                back: back[i],
                                                                joined,
                                                            })}
                                                            className="block rounded-lg px-2 py-2 font-semibold tabular-nums"
                                                            style={shade(
                                                                back[i] /
                                                                    joined,
                                                            )}
                                                        >
                                                            {percent(
                                                                back[i],
                                                                joined,
                                                            )}
                                                        </span>
                                                    )}
                                                </TableCell>
                                            ),
                                        )}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    ) : (
                        <Nothing>{t('noJoined')}</Nothing>
                    );
                }}
            </ListState>
        </Panel>
    );
}

/** One hue, light to dark, with ink that can be read on it. */
const shade = (share: number) => ({
    background: `color-mix(in oklch, var(--primary) ${Math.round(share * 90)}%, var(--muted))`,
    color: share > 0.6 ? 'var(--primary-foreground)' : 'var(--foreground)',
});

function Pages({ days }: { days: Days }) {
    const t = useTranslations('admin.traffic');
    const { number, span } = useFormats();
    const name = usePageName();
    const pages = usePageUse(days);
    return (
        <Panel title={t('pages')} hint={t('pagesHint')} span={3}>
            <ListState query={pages} rows={1}>
                {(rows) =>
                    rows.length ? (
                        <div className="max-h-96 overflow-y-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t('page')}</TableHead>
                                        <TableHead className="text-right">
                                            {t('visitors')}
                                        </TableHead>
                                        <TableHead className="text-right">
                                            {t('visits')}
                                        </TableHead>
                                        <TableHead className="text-right">
                                            {t('time')}
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {rows.map(
                                        ({ page, people, visits, seconds }) => (
                                            <TableRow key={page}>
                                                <TableCell>
                                                    <span className="block font-bold">
                                                        {name(page)}
                                                    </span>
                                                    <span className="text-muted-foreground font-mono text-xs">
                                                        {page}
                                                    </span>
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {number(people)}
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {number(visits)}
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {span(seconds)}
                                                </TableCell>
                                            </TableRow>
                                        ),
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <Nothing>{t('noVisits')}</Nothing>
                    )
                }
            </ListState>
        </Panel>
    );
}

function Calls({ days }: { days: Days }) {
    const t = useTranslations('admin.traffic');
    const { number, short, percent } = useFormats();
    const traffic = useTrafficDays(days);
    return (
        <Panel title={t('calls')} span={6}>
            <ListState query={traffic} rows={1}>
                {(rows) => {
                    const calls = rows.reduce((all, row) => all + row.calls, 0);
                    const failed = rows.reduce(
                        (all, row) => all + row.failed,
                        0,
                    );
                    return (
                        <>
                            <div className="flex flex-wrap gap-x-10 gap-y-4">
                                <Figure
                                    small
                                    value={number(calls)}
                                    text={t('callsText')}
                                />
                                <Figure
                                    small
                                    value={percent(failed, calls)}
                                    text={t('failedText', {
                                        count: number(failed),
                                    })}
                                />
                            </div>
                            <DayChart
                                label={t('calls')}
                                data={rows}
                                as="columns"
                                format={number}
                                axis={short}
                                height="h-48"
                                series={[
                                    {
                                        key: 'calls',
                                        name: t('callsText'),
                                        color: 'var(--chart-2)',
                                    },
                                ]}
                            />
                        </>
                    );
                }}
            </ListState>
        </Panel>
    );
}

function Routes({ days }: { days: Days }) {
    const t = useTranslations('admin.traffic');
    const { number, percent, ms } = useFormats();
    const routes = useRouteUse(days);
    return (
        <Panel title={t('routes')} hint={t('routesHint')}>
            <ListState query={routes} rows={1}>
                {(rows) =>
                    rows.length ? (
                        <div className="max-h-[36rem] overflow-y-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>{t('route')}</TableHead>
                                        {(
                                            [
                                                'calls',
                                                'errors',
                                                'refused',
                                                'half',
                                                'most',
                                                'slowest',
                                            ] as const
                                        ).map((name) => (
                                            <TableHead
                                                key={name}
                                                className="text-right"
                                            >
                                                {t(`column.${name}`)}
                                            </TableHead>
                                        ))}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {rows.map((row) => (
                                        <TableRow
                                            key={`${row.method} ${row.route}`}
                                            className="tabular-nums"
                                        >
                                            <TableCell className="font-mono text-sm">
                                                <b>{row.method}</b>{' '}
                                                {row.route.replace(
                                                    '/api/v1',
                                                    '',
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {number(row.calls)}
                                            </TableCell>
                                            <TableCell
                                                className={cn(
                                                    'text-right',
                                                    row.failed &&
                                                        'text-destructive font-bold',
                                                )}
                                            >
                                                {row.failed
                                                    ? `${number(row.failed)} (${percent(row.failed, row.calls)})`
                                                    : '0'}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {number(row.refused)}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {ms(row.p50Ms)}
                                            </TableCell>
                                            <TableCell
                                                className={cn(
                                                    'text-right',
                                                    row.p95Ms > 1000 &&
                                                        'text-warning font-bold',
                                                )}
                                            >
                                                {ms(row.p95Ms)}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {ms(row.maxMs)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <Nothing>{t('noCalls')}</Nothing>
                    )
                }
            </ListState>
        </Panel>
    );
}
