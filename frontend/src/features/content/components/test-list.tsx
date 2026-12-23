'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconTile, kindLooks, skillLooks } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import {
    exams,
    known,
    Pager,
    SearchBar,
    useListFilters,
} from '@/components/list-filters';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { ManagedTest, Scope, TestStatus } from '../api/tests';
import { useTests } from '../hooks/use-tests';
import { isReturned, StatusBadge, useTestText } from './test-labels';

export const pageSize = 20;

/** Tests with their filters. */
export function TestList({
    scope,
    statuses,
    defaultStatus,
    renderActions,
    empty,
}: {
    scope: Scope;
    statuses: TestStatus[];
    /** Without one the list starts with every status. */
    defaultStatus?: TestStatus;
    renderActions: (test: ManagedTest) => ReactNode;
    /** Shown while there is no test at all, or none with the default status. */
    empty: ReactNode;
}) {
    const t = useTranslations('content');
    const message = useErrorMessage();
    const filters = useListFilters();
    const { params, title, page, filter } = filters;
    const status = known(params.get('status'), statuses) ?? defaultStatus;
    const examCode = known(params.get('exam'), exams);
    const list = useTests(scope, {
        status,
        examCode,
        title: title || undefined,
        page,
        size: pageSize,
    });
    const tests = list.data?.data ?? [];
    const total = list.data?.meta.total ?? 0;
    const narrowed = !!(examCode || title || params.get('status') || page);

    if (list.isSuccess && !total && !narrowed && !defaultStatus) return empty;
    return (
        <Tabs
            value={status ?? 'ALL'}
            onValueChange={(next) =>
                filter({
                    status:
                        next === 'ALL' || next === defaultStatus
                            ? undefined
                            : next,
                })
            }
            className="gap-5"
        >
            <div className="flex flex-wrap items-center justify-between gap-3">
                <TabsList aria-label={t('list.status')}>
                    {!defaultStatus && (
                        <TabsTrigger value="ALL">{t('list.all')}</TabsTrigger>
                    )}
                    {statuses.map((code) => (
                        <TabsTrigger key={code} value={code}>
                            {t(`status.${code}`)}
                        </TabsTrigger>
                    ))}
                </TabsList>
                <SearchBar filters={filters} exam={examCode} />
            </div>
            <TabsContent value={status ?? 'ALL'} className="grid gap-4">
                {list.error ? (
                    <div className="grid justify-items-start gap-3">
                        <FormError>{message(list.error)}</FormError>
                        <Button
                            variant="outline"
                            onClick={() => void list.refetch()}
                        >
                            {t('retry')}
                        </Button>
                    </div>
                ) : list.isPending ? (
                    <Card aria-busy className="gap-5 px-6">
                        {[0, 1, 2].map((row) => (
                            <Skeleton key={row} className="h-12 rounded-2xl" />
                        ))}
                    </Card>
                ) : tests.length ? (
                    <Card
                        aria-busy={list.isPlaceholderData}
                        className="block px-5 py-2 transition-opacity aria-busy:opacity-60 md:px-6"
                    >
                        <ul className="divide-y">
                            {tests.map((test) => (
                                <Row key={test.id} scope={scope} test={test}>
                                    {renderActions(test)}
                                </Row>
                            ))}
                        </ul>
                    </Card>
                ) : !narrowed ? (
                    empty
                ) : (
                    <Card className="items-center gap-4 px-6 py-12 text-center">
                        <p className="text-lg font-bold">{t('list.noMatch')}</p>
                        <Button
                            variant="outline"
                            onClick={() => filters.clear()}
                        >
                            {t('list.clear')}
                        </Button>
                    </Card>
                )}
                <Pager filters={filters} total={total} size={pageSize} />
            </TabsContent>
        </Tabs>
    );
}

function Row({
    scope,
    test,
    children,
}: {
    scope: Scope;
    test: ManagedTest;
    children: ReactNode;
}) {
    const t = useTranslations('content');
    const text = useTestText();
    const { lastReview } = test;
    const returned = isReturned(test);
    const look =
        test.kind === 'FULL'
            ? kindLooks.FULL
            : (skillLooks[test.skills[0]] ?? kindLooks.PART);
    const when =
        test.status === 'PUBLISHED' && test.publishedAt
            ? t('list.publishedOn', { date: text.date(test.publishedAt) })
            : test.status === 'IN_REVIEW' && lastReview
              ? t('list.submittedOn', {
                    date: `${text.date(lastReview.createdAt)} ${text.time(lastReview.createdAt)}`,
                })
              : t('list.createdOn', { date: text.date(test.createdAt) });
    return (
        <li className="flex items-start gap-4 py-4 md:items-center">
            <IconTile {...look} />
            <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row md:items-center">
                <div className="min-w-0 flex-1">
                    <Link
                        href={`/${scope}/tests/${test.id}`}
                        className="hover:text-brand-text focus-visible:ring-ring/50 rounded-md text-lg leading-snug font-extrabold break-words outline-none focus-visible:ring-[3px]"
                    >
                        {test.title}
                    </Link>
                    <p className="text-muted-foreground text-sm font-semibold">
                        {text.scope(test)}
                        {scope === 'admin' &&
                            ` · ${test.createdByName ?? t('unknownUser')}`}
                        {` · ${when}`}
                    </p>
                    {returned && (
                        <p className="bg-warning-soft mt-2 rounded-2xl px-4 py-2.5 text-[0.9375rem] break-words whitespace-pre-line">
                            <strong className="font-extrabold">
                                {t('reviewerOn', {
                                    date: text.date(lastReview!.createdAt),
                                })}
                            </strong>{' '}
                            {lastReview!.note}
                        </p>
                    )}
                </div>
                <div className="flex shrink-0 items-center gap-3">
                    <StatusBadge status={test.status} returned={returned} />
                    {children}
                </div>
            </div>
        </li>
    );
}
