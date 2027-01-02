'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ListState } from '@/components/list-state';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import {
    useAiUsage,
    useFunnel,
    useMoney,
    useOnline,
    usePageUse,
    useSettings,
    useSystem,
    useTrafficDays,
} from '../hooks/use-admin-data';
import { sumUp, towardsCap } from '../utils/ai-costs';
import { daysOf } from '../utils/days';
import { useFormats } from '../utils/format';
import { byPart, usePageName } from '../utils/pages';
import { DayChart } from './day-chart';
import { FunnelSteps } from './funnel-steps';
import { Meter } from './meter';
import { Bento, Figure, Nothing, Panel } from './panel';
import { RankChart } from './rank-chart';
import { Services } from './services';
import { ToDo } from './to-do';

const month = () => daysOf('30');

/** The site at a glance. Each panel answers one question and leads to the page with the rest. */
export function Overview() {
    const t = useTranslations('admin.overview');
    const pays = useAccount().session.permissions.includes('billing:manage');
    return (
        <Workspace wide title={t('title')}>
            <Bento>
                <Now />
                <ToDo />
                {pays && (
                    <>
                        <AiMoney />
                        <Income />
                    </>
                )}
                <Health />
                <Used />
                <Panel title={t('funnel')} hint={t('last30')} span={2}>
                    <Funnel />
                </Panel>
            </Bento>
        </Workspace>
    );
}

function Now() {
    const t = useTranslations('admin.overview');
    const { short, number } = useFormats();
    const online = useOnline();
    const days = useTrafficDays(month());
    return (
        <Panel
            title={t('people')}
            link={{ href: '/admin/traffic', text: t('more') }}
            span={4}
        >
            <ListState query={online} rows={1}>
                {(now) => (
                    <div className="flex flex-wrap items-end gap-x-10 gap-y-4">
                        <Figure value={now.online} text={t('online')} />
                        <Figure small value={now.today} text={t('today')} />
                        <Figure small value={now.week} text={t('week')} />
                        <Figure small value={now.month} text={t('month')} />
                    </div>
                )}
            </ListState>
            <ListState query={days} rows={1}>
                {(rows) => (
                    <DayChart
                        label={t('perDay')}
                        data={rows}
                        as="area"
                        format={number}
                        axis={short}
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

function AiMoney() {
    const t = useTranslations('admin.overview');
    const { usd, percent } = useFormats();
    const range = daysOf('month');
    const usage = useAiUsage(range);
    const settings = useSettings();
    const amount = (code: string) =>
        settings.data?.find((one) => one.code === code)?.amount;
    const budget = amount('AI_BUDGET_USD');
    const cap = amount('AI_CAP_USD');
    return (
        <Panel
            title={t('ai')}
            link={{ href: '/admin/money', text: t('more') }}
            span={2}
        >
            <ListState query={usage} rows={1}>
                {(rows) => {
                    const { usd: spent, calls, failed } = sumUp(rows, range);
                    return (
                        <>
                            <Figure value={usd(spent)} text={t('aiMonth')} />
                            {!!budget && (
                                <Meter
                                    name={t('budget', { amount: usd(budget) })}
                                    words={percent(spent, budget)}
                                    share={spent / budget}
                                />
                            )}
                            {!!cap && (
                                <Meter
                                    name={t('cap', { amount: usd(cap) })}
                                    words={percent(towardsCap(rows), cap)}
                                    share={towardsCap(rows) / cap}
                                />
                            )}
                            <p className="text-muted-foreground mt-auto font-semibold">
                                {t('calls', { calls, failed })}
                            </p>
                        </>
                    );
                }}
            </ListState>
        </Panel>
    );
}

function Income() {
    const t = useTranslations('admin.overview');
    const { vnd, short } = useFormats();
    const money = useMoney(month());
    return (
        <Panel
            title={t('income')}
            link={{ href: '/admin/orders', text: t('orders') }}
            span={2}
        >
            <ListState query={money} rows={1}>
                {({ days, plans }) => {
                    const paid = days.reduce(
                        (all, day) => all + day.paidVnd - day.refundedVnd,
                        0,
                    );
                    const buyers = plans.reduce(
                        (all, one) => all + one.paid,
                        0,
                    );
                    return (
                        <>
                            <Figure value={vnd(paid)} text={t('incomeText')} />
                            {paid > 0 && (
                                <DayChart
                                    label={t('income')}
                                    data={days}
                                    as="columns"
                                    format={vnd}
                                    axis={short}
                                    height="h-32"
                                    series={[
                                        {
                                            key: 'paidVnd',
                                            name: t('paid'),
                                            color: 'var(--chart-4)',
                                        },
                                    ]}
                                />
                            )}
                            <p className="text-muted-foreground mt-auto font-semibold">
                                {t('buyers', { count: buyers })}
                            </p>
                        </>
                    );
                }}
            </ListState>
        </Panel>
    );
}

function Health() {
    const t = useTranslations('admin.overview');
    const system = useSystem();
    return (
        <Panel
            title={t('health')}
            link={{ href: '/admin/system', text: t('more') }}
            span={2}
        >
            <ListState query={system} rows={1}>
                {({ services }) => <Services services={services} />}
            </ListState>
        </Panel>
    );
}

function Used() {
    const t = useTranslations('admin.overview');
    const { span, number } = useFormats();
    const name = usePageName();
    const pages = usePageUse(month());
    return (
        <Panel title={t('used')} hint={t('usedHint')} span={4}>
            <ListState query={pages} rows={1}>
                {(rows) => {
                    const parts = byPart(rows).slice(0, 7);
                    return parts.length ? (
                        <RankChart
                            label={t('used')}
                            unit={t('time')}
                            format={span}
                            data={parts.map(({ page, seconds, visits }) => ({
                                name: name(page),
                                value: seconds,
                                more: [
                                    {
                                        name: t('visits'),
                                        value: number(visits),
                                    },
                                ],
                            }))}
                        />
                    ) : (
                        <Nothing>{t('noVisits')}</Nothing>
                    );
                }}
            </ListState>
        </Panel>
    );
}

function Funnel() {
    const t = useTranslations('admin.overview');
    const funnel = useFunnel(month());
    return (
        <ListState query={funnel} rows={1}>
            {(steps) =>
                steps.joined ? (
                    <FunnelSteps {...steps} />
                ) : (
                    <Nothing>
                        {t.rich('noJoined', {
                            link: (text) => (
                                <Link
                                    href="/admin/users"
                                    className="text-brand-text underline-offset-4 hover:underline"
                                >
                                    {text}
                                </Link>
                            ),
                        })}
                    </Nothing>
                )
            }
        </ListState>
    );
}
