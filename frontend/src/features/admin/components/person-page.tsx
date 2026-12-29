'use client';

import { Peek } from '@doan-labs/peek';
import { useNow, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ListState } from '@/components/list-state';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import type { Person } from '../api/admin';
import {
    useAiUsage,
    useFailures,
    useHistory,
    usePerson,
} from '../hooks/use-admin-data';
import { aiGroups, sumUp } from '../utils/ai-costs';
import { daysOf, eachDay } from '../utils/days';
import { useFormats } from '../utils/format';
import { usePageName } from '../utils/pages';
import { Actions } from './actions';
import { DayChart } from './day-chart';
import { Failures } from './failures';
import { Given } from './given';
import { OpenFeatures } from './open-features';
import { Bento, Figure, Nothing, Panel } from './panel';
import { PersonBadges } from './people-page';

/** One account: what it does here, what it may do, and what to change about it. */
export function PersonPage({
    userId,
    actions,
    notice,
}: {
    userId: string;
    /** Roles, plan and safety belong to another feature, so the page brings them. */
    actions: ReactNode;
    /** Shown first, also when the account itself is gone. */
    notice?: ReactNode;
}) {
    const t = useTranslations('admin.person');
    const people = useTranslations('admin.people');
    const query = usePerson(userId);
    const pays = useAccount().session.permissions.includes('billing:manage');
    const back = { href: '/admin/users', text: people('title') };
    if (!query.data)
        return (
            <Workspace wide title={t('title')} back={back}>
                {notice}
                <ListState query={query}>{() => null}</ListState>
            </Workspace>
        );
    const { person } = query.data;
    return (
        <Workspace
            wide
            title={person.name}
            back={back}
            cover={
                <Peek name={person.id} size={52} square={false} title={false} />
            }
            description={
                <>
                    {person.email ?? people('noEmail')}
                    <PersonBadges person={person} />
                </>
            }
            actions={actions}
        >
            {notice}
            <Bento>
                <Time data={query.data} />
                <Visits data={query.data} />
                <OpenFeatures userId={userId} />
                {pays && <Given userId={userId} />}
                {pays && <Ai userId={userId} />}
                <Devices data={query.data} />
                <Changes userId={userId} />
                <Trouble userId={userId} />
            </Bento>
        </Workspace>
    );
}

function Time({ data: { person, days } }: { data: Person }) {
    const t = useTranslations('admin.person');
    const unit = useTranslations('admin.unit');
    const { span, ago, date } = useFormats();
    const now = useNow({ updateInterval: 60_000 });
    const byDay = new Map(days.map(({ day, seconds }) => [day, seconds]));
    const rows = eachDay(daysOf('30')).map((day) => ({
        day,
        minutes: Math.ceil((byDay.get(day) ?? 0) / 60),
    }));
    return (
        <Panel title={t('time')} hint={t('timeHint')} span={4}>
            <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
                <Figure value={span(person.seconds)} text={t('last30')} />
                <Figure
                    small
                    value={person.seenAt ? ago(person.seenAt, now) : '—'}
                    text={t('seen')}
                />
                <Figure
                    small
                    value={date(person.joinedAt)}
                    text={t('joined')}
                />
            </div>
            <DayChart
                label={t('time')}
                data={rows}
                as="columns"
                format={(minutes) => span(minutes * 60)}
                axis={(minutes) => unit('short', { count: minutes })}
                height="h-44"
                series={[
                    {
                        key: 'minutes',
                        name: t('onSite'),
                        color: 'var(--chart-1)',
                    },
                ]}
            />
        </Panel>
    );
}

function Visits({ data: { stays } }: { data: Person }) {
    const t = useTranslations('admin.person');
    const { time, span } = useFormats();
    const page = usePageName();
    return (
        <Panel title={t('visits')} hint={t('visitsHint')} span={2}>
            {stays.length ? (
                <ol className="border-border grid max-h-96 gap-4 overflow-y-auto border-l-2 pl-4">
                    {stays.map(({ page: at, startedAt, seconds }) => (
                        <li key={startedAt + at}>
                            <p className="font-bold">{page(at)}</p>
                            <p className="text-muted-foreground font-medium">
                                <time dateTime={startedAt}>
                                    {time(startedAt)}
                                </time>{' '}
                                · {span(seconds)}
                            </p>
                        </li>
                    ))}
                </ol>
            ) : (
                <Nothing>{t('noVisits')}</Nothing>
            )}
        </Panel>
    );
}

function Ai({ userId }: { userId: string }) {
    const t = useTranslations('admin.person');
    const group = useTranslations('admin.aiGroup');
    const { usd } = useFormats();
    const range = daysOf('30');
    const usage = useAiUsage(range, userId);
    return (
        <Panel title={t('ai')} span={2}>
            <ListState query={usage} rows={1}>
                {(rows) => {
                    const { groups, usd: all, calls } = sumUp(rows, range);
                    return calls ? (
                        <>
                            <Figure
                                value={usd(all)}
                                text={t('aiText', { count: calls })}
                            />
                            <dl className="grid gap-2">
                                {aiGroups
                                    .filter((key) => groups[key])
                                    .map((key) => (
                                        <div
                                            key={key}
                                            className="flex justify-between gap-4"
                                        >
                                            <dt className="font-semibold">
                                                {group(key)}
                                            </dt>
                                            <dd className="font-bold tabular-nums">
                                                {usd(groups[key])}
                                            </dd>
                                        </div>
                                    ))}
                            </dl>
                        </>
                    ) : (
                        <Nothing>{t('noAi')}</Nothing>
                    );
                }}
            </ListState>
        </Panel>
    );
}

function Devices({ data: { devices } }: { data: Person }) {
    const t = useTranslations('admin.person');
    const { time } = useFormats();
    return (
        <Panel title={t('devices')} hint={t('devicesHint')} span={2}>
            {devices.length ? (
                <ul className="grid divide-y">
                    {devices.map(({ name, signedInAt, renewedAt }) => (
                        <li
                            key={signedInAt}
                            className="py-2.5 first:pt-0 last:pb-0"
                        >
                            <p className="font-bold break-words">{name}</p>
                            <p className="text-muted-foreground font-medium">
                                {t('signedIn', { time: time(signedInAt) })} ·{' '}
                                {t('renewed', { time: time(renewedAt) })}
                            </p>
                        </li>
                    ))}
                </ul>
            ) : (
                <Nothing>{t('noDevices')}</Nothing>
            )}
        </Panel>
    );
}

function Changes({ userId }: { userId: string }) {
    const t = useTranslations('admin.person');
    const history = useHistory({ targetId: userId, size: 10 });
    return (
        <Panel title={t('changes')} hint={t('changesHint')} span={4}>
            <ListState query={history} rows={1}>
                {({ data }) =>
                    data.length ? (
                        <Actions actions={data} />
                    ) : (
                        <Nothing>{t('noChanges')}</Nothing>
                    )
                }
            </ListState>
        </Panel>
    );
}

/** Only shown when there was some. */
function Trouble({ userId }: { userId: string }) {
    const t = useTranslations('admin.person');
    const failures = useFailures({ userId, size: 10 });
    if (!failures.data?.data.length) return null;
    return (
        <Panel title={t('failures')} hint={t('failuresHint')}>
            <Failures failures={failures.data.data} />
        </Panel>
    );
}
