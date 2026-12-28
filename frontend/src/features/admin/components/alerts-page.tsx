'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Workspace } from '@/components/workspace';
import type { Alert } from '../api/admin';
import { useAlerts, useSystem } from '../hooks/use-admin-data';
import { useFormats } from '../utils/format';
import { Limits } from './limits';
import { Bento, Nothing, Panel } from './panel';
import { serviceNames } from './services';

const size = 20;

/** What is wrong now, what was, and from which number on BandUp says so. */
export function AlertsPage() {
    const t = useTranslations('admin.alerts');
    const filters = useListFilters();
    const alerts = useAlerts(filters.page, size);
    // Open ones come first, whatever page of the past is shown.
    const newest = useAlerts(0, size);
    const system = useSystem();
    return (
        <Workspace
            wide
            title={t('title')}
            description={
                system.data && t(system.data.discord ? 'discord' : 'noDiscord')
            }
        >
            <Bento>
                <Panel title={t('open')} span={6}>
                    <ListState query={newest} rows={1}>
                        {({ data }) => {
                            const open = data.filter(
                                ({ closedAt }) => !closedAt,
                            );
                            return open.length ? (
                                <Alerts alerts={open} />
                            ) : (
                                <Nothing>{t('noneOpen')}</Nothing>
                            );
                        }}
                    </ListState>
                </Panel>
                <Panel title={t('past')} hint={t('pastHint')} span={3}>
                    <ListState query={alerts} rows={1}>
                        {({ data, meta }) => {
                            const past = data.filter(
                                ({ closedAt }) => closedAt,
                            );
                            return (
                                <>
                                    {past.length ? (
                                        <Alerts alerts={past} />
                                    ) : (
                                        <Nothing>{t('nonePast')}</Nothing>
                                    )}
                                    <Pager
                                        filters={filters}
                                        total={meta.total}
                                        size={size}
                                    />
                                </>
                            );
                        }}
                    </ListState>
                </Panel>
                <Panel title={t('limits')} hint={t('limitsHint')} span={3}>
                    <Limits
                        codes={[
                            'ALERT_ERRORS',
                            'ALERT_SLOW_MS',
                            'ALERT_JOBS',
                            'ALERT_SIGN_INS',
                            'ALERT_SPEECH_PERCENT',
                            'ALERT_CALL_PERCENT',
                        ]}
                    />
                    <p className="text-muted-foreground text-sm font-medium">
                        {t.rich('budget', {
                            link: (text) => (
                                <Link
                                    href="/admin/features"
                                    className="text-brand-text font-bold underline-offset-4 hover:underline"
                                >
                                    {text}
                                </Link>
                            ),
                        })}
                    </p>
                </Panel>
            </Bento>
        </Workspace>
    );
}

const pages: Partial<Record<Alert['kind'], string>> = {
    AI_MONEY: '/admin/money',
    CALL_GB: '/admin/money',
    SPEECH_HOURS: '/admin/money',
    SPEECH_MONEY: '/admin/money',
    ERRORS: '/admin/system',
    SLOW_ROUTE: '/admin/traffic',
    JOBS: '/admin/system',
    SERVICE: '/admin/system',
    PAYMENT: '/admin/orders',
};

function Alerts({ alerts }: { alerts: Alert[] }) {
    const t = useTranslations('admin.alerts');
    const service = useTranslations('admin.service');
    const { time } = useFormats();
    const subjectOf = ({ kind, subject }: Alert) => {
        if (kind === 'SERVICE') {
            const known = serviceNames.find((one) => one === subject);
            return known ? service(`name.${known}`) : subject;
        }
        // The others name the month or the program, which the title says already.
        return ['SLOW_ROUTE', 'PAYMENT', 'AI_MONEY', 'SPEECH_MONEY'].includes(
            kind,
        )
            ? subject
            : null;
    };
    return (
        <ul className="grid divide-y">
            {alerts.map((alert) => {
                const { id, kind, detail, openedAt, closedAt } = alert;
                const page = pages[kind];
                return (
                    <li
                        key={id}
                        className="flex flex-wrap items-center gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0"
                    >
                        <div className="min-w-0 flex-1 basis-60">
                            <p className="font-bold">{t(`kind.${kind}`)}</p>
                            <p className="text-muted-foreground font-medium break-words">
                                {[subjectOf(alert), detail]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </p>
                        </div>
                        <p className="text-muted-foreground font-medium tabular-nums">
                            {time(openedAt)}
                            {closedAt &&
                                closedAt !== openedAt &&
                                ` – ${time(closedAt)}`}
                        </p>
                        {page && !closedAt && (
                            <Link
                                href={page}
                                className="text-brand-text font-bold underline-offset-4 hover:underline"
                            >
                                {t('look')}
                            </Link>
                        )}
                    </li>
                );
            })}
        </ul>
    );
}
