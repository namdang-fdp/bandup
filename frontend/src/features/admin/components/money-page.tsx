'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ListState } from '@/components/list-state';
import { Workspace } from '@/components/workspace';
import type { Days } from '../api/admin';
import {
    useAiUsage,
    useAiUsers,
    useFreeTier,
    useMoney,
    useSettings,
} from '../hooks/use-admin-data';
import { aiGroups, sumUp } from '../utils/ai-costs';
import { useFormats } from '../utils/format';
import { palette } from './chart-parts';
import { DayChart } from './day-chart';
import { Meter } from './meter';
import { Bento, Figure, Nothing, Panel } from './panel';
import { RangeSegments, useRange } from './range-segments';
import { RankChart } from './rank-chart';

/** What came in, what AI took, and what is left of the free parts. */
export function MoneyPage() {
    const t = useTranslations('admin.money');
    const { days, ...range } = useRange('month');
    return (
        <Workspace
            wide
            title={t('title')}
            actions={<RangeSegments {...range} />}
        >
            <Bento>
                <Kept days={days} />
                <AiDays days={days} />
                <AiParts days={days} />
                <Income days={days} />
                <AiUsers days={days} />
                <Plans days={days} />
                <FreeParts />
            </Bento>
        </Workspace>
    );
}

/** Income without refunds, less AI at the stated rate. */
function Kept({ days }: { days: Days }) {
    const t = useTranslations('admin.money');
    const { vnd, usd, number } = useFormats();
    const money = useMoney(days);
    const usage = useAiUsage(days);
    const settings = useSettings();
    const rate = settings.data?.find(({ code }) => code === 'USD_VND')?.amount;
    return (
        <Panel title={t('kept')} span={2}>
            <ListState query={money} rows={1}>
                {(income) => {
                    const paid = income.days.reduce(
                        (all, day) => all + day.paidVnd,
                        0,
                    );
                    const refunded = income.days.reduce(
                        (all, day) => all + day.refundedVnd,
                        0,
                    );
                    const spent = usage.data && sumUp(usage.data, days).usd;
                    const known = spent !== undefined && !!rate;
                    const lines = [
                        [t('paid'), vnd(paid)],
                        [t('refunded'), vnd(-refunded)],
                        [
                            t('aiCost'),
                            known
                                ? `${vnd(-spent * rate)} (${usd(spent)})`
                                : usage.isError
                                  ? t('unknown')
                                  : '…',
                        ],
                    ];
                    return (
                        <>
                            <Figure
                                value={
                                    known
                                        ? vnd(paid - refunded - spent * rate)
                                        : vnd(paid - refunded)
                                }
                                text={known ? t('keptText') : t('withoutAi')}
                            />
                            <dl className="grid gap-2">
                                {lines.map(([name, value]) => (
                                    <div
                                        key={name}
                                        className="flex justify-between gap-4"
                                    >
                                        <dt className="font-semibold">
                                            {name}
                                        </dt>
                                        <dd className="text-right font-bold tabular-nums">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                            {!!rate && (
                                <p className="text-muted-foreground mt-auto text-sm font-medium">
                                    {t('rate', { rate: number(rate) })}{' '}
                                    <Link
                                        href="/admin/features"
                                        className="text-brand-text font-bold underline-offset-4 hover:underline"
                                    >
                                        {t('changeRate')}
                                    </Link>
                                </p>
                            )}
                        </>
                    );
                }}
            </ListState>
        </Panel>
    );
}

function AiDays({ days }: { days: Days }) {
    const t = useTranslations('admin.money');
    const group = useTranslations('admin.aiGroup');
    const { usd } = useFormats();
    const usage = useAiUsage(days);
    return (
        <Panel title={t('aiDays')} span={4}>
            <ListState query={usage} rows={1}>
                {(rows) => {
                    const sum = sumUp(rows, days);
                    if (!rows.length) return <Nothing>{t('noAi')}</Nothing>;
                    return (
                        <DayChart
                            label={t('aiDays')}
                            data={sum.days}
                            as="columns"
                            format={usd}
                            total={t('total')}
                            series={aiGroups
                                .map((key, index) => ({
                                    key,
                                    name: group(key),
                                    color: palette[index],
                                }))
                                .filter(({ key }) => sum.groups[key])}
                        />
                    );
                }}
            </ListState>
        </Panel>
    );
}

function AiParts({ days }: { days: Days }) {
    const t = useTranslations('admin.money');
    const group = useTranslations('admin.aiGroup');
    const { usd, percent, number } = useFormats();
    const usage = useAiUsage(days);
    return (
        <Panel title={t('aiParts')} span={3}>
            <ListState query={usage} rows={1}>
                {(rows) => {
                    const {
                        groups,
                        usd: all,
                        calls,
                        failed,
                    } = sumUp(rows, days);
                    if (!rows.length) return <Nothing>{t('noAi')}</Nothing>;
                    return (
                        <>
                            <Figure small value={usd(all)} text={t('total')} />
                            <RankChart
                                label={t('aiParts')}
                                unit={t('cost')}
                                format={usd}
                                data={aiGroups
                                    .filter((key) => groups[key])
                                    .sort((a, b) => groups[b] - groups[a])
                                    .map((key) => ({
                                        name: group(key),
                                        value: groups[key],
                                        more: [
                                            {
                                                name: t('share'),
                                                value: percent(
                                                    groups[key],
                                                    all,
                                                ),
                                            },
                                        ],
                                    }))}
                            />
                            <p className="text-muted-foreground mt-auto font-semibold">
                                {t('calls', {
                                    calls: number(calls),
                                    failed: number(failed),
                                    share: percent(failed, calls),
                                })}
                            </p>
                        </>
                    );
                }}
            </ListState>
        </Panel>
    );
}

function Income({ days }: { days: Days }) {
    const t = useTranslations('admin.money');
    const { vnd, short } = useFormats();
    const money = useMoney(days);
    return (
        <Panel
            title={t('income')}
            link={{ href: '/admin/orders', text: t('orders') }}
            span={3}
        >
            <ListState query={money} rows={1}>
                {({ days: rows }) =>
                    rows.some(({ paidVnd, refundedVnd }) =>
                        Boolean(paidVnd || refundedVnd),
                    ) ? (
                        <DayChart
                            label={t('income')}
                            data={rows}
                            as="columns"
                            format={vnd}
                            axis={short}
                            series={[
                                {
                                    key: 'paidVnd',
                                    name: t('paid'),
                                    color: 'var(--chart-4)',
                                },
                                {
                                    key: 'refundedVnd',
                                    name: t('refunded'),
                                    color: 'var(--chart-1)',
                                },
                            ]}
                        />
                    ) : (
                        <Nothing>{t('noIncome')}</Nothing>
                    )
                }
            </ListState>
        </Panel>
    );
}

function AiUsers({ days }: { days: Days }) {
    const t = useTranslations('admin.money');
    const { usd } = useFormats();
    const users = useAiUsers(days);
    return (
        <Panel title={t('aiUsers')} hint={t('aiUsersHint')} span={2}>
            <ListState query={users} rows={1}>
                {(all) =>
                    all.length ? (
                        <ol className="grid divide-y">
                            {all.map(({ userId, name, usd: cost, calls }) => (
                                <li
                                    key={userId}
                                    className="flex items-baseline gap-3 py-2 first:pt-0 last:pb-0"
                                >
                                    <Link
                                        href={`/admin/users/${userId}`}
                                        className="min-w-0 flex-1 truncate font-bold underline-offset-4 hover:underline"
                                    >
                                        {name}
                                    </Link>
                                    <span className="text-muted-foreground whitespace-nowrap">
                                        {t('callCount', { count: calls })}
                                    </span>
                                    <strong className="tabular-nums">
                                        {usd(cost)}
                                    </strong>
                                </li>
                            ))}
                        </ol>
                    ) : (
                        <Nothing>{t('noAi')}</Nothing>
                    )
                }
            </ListState>
        </Panel>
    );
}

function Plans({ days }: { days: Days }) {
    const t = useTranslations('admin.money');
    const money = useMoney(days);
    return (
        <Panel title={t('plans')} hint={t('plansHint')} span={2}>
            <ListState query={money} rows={1}>
                {({ plans }) =>
                    plans.length ? (
                        <ul className="grid gap-3">
                            {plans.map(
                                ({ planCode, planName, paid, gifts }) => (
                                    <li
                                        key={planCode}
                                        className="flex items-baseline justify-between gap-4"
                                    >
                                        <span className="min-w-0 font-semibold">
                                            {planName}
                                            {gifts > 0 && (
                                                <span className="text-muted-foreground block font-medium">
                                                    {t('gifts', {
                                                        count: gifts,
                                                    })}
                                                </span>
                                            )}
                                        </span>
                                        <strong className="font-heading text-2xl leading-none">
                                            {paid + gifts}
                                        </strong>
                                    </li>
                                ),
                            )}
                        </ul>
                    ) : (
                        <Nothing>{t('noPlans')}</Nothing>
                    )
                }
            </ListState>
        </Panel>
    );
}

function FreeParts() {
    const t = useTranslations('admin.money');
    const { bytes, number, usd } = useFormats();
    const free = useFreeTier();
    const hours = (seconds: number) => number(seconds / 3600);
    return (
        <Panel title={t('free')} hint={t('freeHint')} span={2}>
            <ListState query={free} rows={1}>
                {({
                    callBytes,
                    callVideoCap,
                    callAudioCap,
                    speechSeconds,
                    speechSecondsFree,
                    speechPaidUsd,
                    speechPaidCapUsd,
                }) => (
                    <div className="grid gap-5">
                        {speechSeconds === null ? (
                            <p className="font-semibold">
                                {t('speech')}: {t('unknown')}
                            </p>
                        ) : (
                            <Meter
                                name={t('speech')}
                                words={t('hoursOf', {
                                    used: hours(speechSeconds),
                                    free: hours(speechSecondsFree),
                                })}
                                share={
                                    speechSecondsFree
                                        ? speechSeconds / speechSecondsFree
                                        : 1
                                }
                            />
                        )}
                        {speechPaidUsd === null ? (
                            <p className="font-semibold">
                                {t('speechPaid')}: {t('unknown')}
                            </p>
                        ) : (
                            <Meter
                                name={t('speechPaid')}
                                words={
                                    speechPaidCapUsd
                                        ? `${usd(speechPaidUsd)} / ${usd(speechPaidCapUsd)}`
                                        : t('speechPaidOff')
                                }
                                share={
                                    speechPaidCapUsd
                                        ? speechPaidUsd / speechPaidCapUsd
                                        : 0
                                }
                            />
                        )}
                        <Meter
                            name={t('callVideo')}
                            words={`${bytes(callBytes)} / ${bytes(callVideoCap)}`}
                            share={callVideoCap ? callBytes / callVideoCap : 1}
                        />
                        <Meter
                            name={t('callAudio')}
                            words={`${bytes(callBytes)} / ${bytes(callAudioCap)}`}
                            share={callAudioCap ? callBytes / callAudioCap : 1}
                        />
                    </div>
                )}
            </ListState>
        </Panel>
    );
}
