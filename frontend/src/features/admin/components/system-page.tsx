'use client';

import { Search } from 'lucide-react';
import { useNow, useTranslations } from 'next-intl';
import { ListState } from '@/components/list-state';
import { Pager, useListFilters } from '@/components/list-filters';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Workspace } from '@/components/workspace';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import {
    useFailedJobs,
    useFailures,
    useJobAction,
    useSystem,
} from '../hooks/use-admin-data';
import { useFormats } from '../utils/format';
import { AnnouncementForm } from './announcement-form';
import { Failures } from './failures';
import { Bento, Figure, Nothing, Panel } from './panel';
import { Services } from './services';
import { FormError } from '@/components/form-error';

/** Whether everything runs, and what to do when something does not. */
export function SystemPage() {
    const t = useTranslations('admin.system');
    const system = useSystem();
    const { bytes, ago, time } = useFormats();
    const now = useNow({ updateInterval: 60_000 });
    return (
        <Workspace wide title={t('title')}>
            <Bento>
                <Panel title={t('services')} hint={t('servicesHint')} span={2}>
                    <ListState query={system} rows={1}>
                        {({ services }) => <Services services={services} />}
                    </ListState>
                </Panel>
                <Panel title={t('version')} span={2}>
                    <ListState query={system} rows={1}>
                        {({ builtAt, startedAt, databaseBytes }) => (
                            <div className="grid gap-5">
                                <Figure
                                    value={builtAt ? time(builtAt) : '—'}
                                    small
                                    text={t('built')}
                                />
                                <Figure
                                    value={ago(startedAt, now)}
                                    small
                                    text={t('started')}
                                />
                                <Figure
                                    value={bytes(databaseBytes)}
                                    small
                                    text={t('database')}
                                />
                            </div>
                        )}
                    </ListState>
                </Panel>
                <Panel title={t('work')} span={2}>
                    <ListState query={system} rows={1}>
                        {({ jobs }) => (
                            <>
                                <Figure
                                    value={jobs.failed}
                                    text={t('failed')}
                                />
                                <dl className="grid gap-2">
                                    {(
                                        [
                                            'waiting',
                                            'running',
                                            'succeeded',
                                        ] as const
                                    ).map((state) => (
                                        <div
                                            key={state}
                                            className="flex justify-between gap-4"
                                        >
                                            <dt className="font-semibold">
                                                {t(state)}
                                            </dt>
                                            <dd className="font-bold tabular-nums">
                                                {jobs[state]}
                                            </dd>
                                        </div>
                                    ))}
                                </dl>
                            </>
                        )}
                    </ListState>
                </Panel>
                <FailedWork />
                <Panel title={t('notice')} hint={t('noticeHint')} span={3}>
                    <AnnouncementForm />
                </Panel>
                <Errors />
            </Bento>
        </Workspace>
    );
}

function FailedWork() {
    const t = useTranslations('admin.system');
    const message = useErrorMessage();
    const { time } = useFormats();
    const jobs = useFailedJobs();
    const act = useJobAction();
    return (
        <Panel title={t('failedWork')} hint={t('failedWorkHint')} span={3}>
            <FormError>{act.error && message(act.error)}</FormError>
            <ListState query={jobs} rows={1}>
                {(all) =>
                    all.length ? (
                        <ul className="grid max-h-96 divide-y overflow-y-auto">
                            {all.map(({ id, name, error, failedAt }) => (
                                <li
                                    key={id}
                                    className="flex flex-wrap items-center gap-3 py-3 first:pt-0"
                                >
                                    <div className="min-w-0 flex-1 basis-48">
                                        <p className="font-bold break-words">
                                            {name}
                                        </p>
                                        <p className="text-muted-foreground font-medium break-words">
                                            {[time(failedAt), error]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </p>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled={act.isPending}
                                        aria-label={`${t('retry')}: ${name}`}
                                        onClick={() =>
                                            act.mutate({ id, again: true })
                                        }
                                    >
                                        {t('retry')}
                                    </Button>
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        disabled={act.isPending}
                                        aria-label={`${t('giveUp')}: ${name}`}
                                        onClick={() =>
                                            act.mutate({ id, again: false })
                                        }
                                    >
                                        {t('giveUp')}
                                    </Button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <Nothing>{t('noFailedWork')}</Nothing>
                    )
                }
            </ListState>
        </Panel>
    );
}

function Errors() {
    const t = useTranslations('admin.system');
    const filters = useListFilters();
    const size = 20;
    const failures = useFailures({
        req: filters.title || undefined,
        page: filters.page,
        size,
    });
    return (
        <Panel
            title={t('errors')}
            hint={t('errorsHint')}
            actions={
                <div
                    role="search"
                    className="bg-muted focus-within:ring-ring/50 flex h-11 w-full items-center rounded-full pl-4 focus-within:ring-[3px] sm:w-72"
                >
                    <Search
                        aria-hidden
                        className="text-muted-foreground size-5 shrink-0"
                    />
                    <Input
                        type="search"
                        value={filters.typed}
                        maxLength={64}
                        aria-label={t('searchReq')}
                        placeholder={t('searchReq')}
                        className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 font-mono text-sm focus-visible:ring-0"
                        onChange={({ target }) => filters.search(target.value)}
                    />
                </div>
            }
        >
            <ListState query={failures} rows={1}>
                {({ data, meta }) =>
                    data.length ? (
                        <>
                            <Failures failures={data} />
                            <Pager
                                filters={filters}
                                total={meta.total}
                                size={size}
                            />
                        </>
                    ) : (
                        <Nothing>
                            {t(filters.title ? 'noMatch' : 'noErrors')}
                        </Nothing>
                    )
                }
            </ListState>
        </Panel>
    );
}
