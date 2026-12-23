'use client';

import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FormError } from '@/components/form-error';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { ExamCode, ManagedTest, Scope, TestStatus } from '../api/tests';
import { useTests } from '../hooks/use-tests';
import {
    IconTile,
    isReturned,
    kindLooks,
    skillLooks,
    StatusBadge,
    useTestText,
} from './test-labels';

export const pageSize = 20;
const exams: ExamCode[] = ['VSTEP', 'IELTS'];
const known = <T extends string>(value: string | null, allowed: T[]) =>
    allowed.find((item) => item === value);

/** Tests with their filters, which live in the address so Back brings them back. */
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
    /** Shown while there is no test at all. */
    empty: ReactNode;
}) {
    const t = useTranslations('content');
    const message = useErrorMessage();
    const router = useRouter();
    const path = usePathname();
    const params = useSearchParams();
    const status = known(params.get('status'), statuses) ?? defaultStatus;
    const examCode = known(params.get('exam'), exams);
    const title = (params.get('title') ?? '').slice(0, 200);
    const page = Math.max(0, Math.floor(Number(params.get('page')) || 1) - 1);
    const list = useTests(scope, {
        status,
        examCode,
        title: title || undefined,
        page,
        size: pageSize,
    });
    const [typed, type] = useState(title);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    /** Reads the address when it runs: a search still waiting must not undo a newer filter. */
    function filter(changes: Record<string, string | undefined>) {
        const next = new URLSearchParams(window.location.search);
        next.delete('page');
        for (const [name, value] of Object.entries(changes)) {
            if (value) next.set(name, value);
            else next.delete(name);
        }
        router.replace(next.size ? `${path}?${next}` : path, { scroll: false });
    }
    const tests = list.data?.data ?? [];
    const total = list.data?.meta.total ?? 0;
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const narrowed = !!(examCode || title || params.get('status') || page);

    if (list.isSuccess && !total && !narrowed) return empty;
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
                <div
                    role="search"
                    className="bg-card focus-within:ring-ring/50 flex h-11 w-full items-center rounded-full pl-4 shadow-sm focus-within:ring-[3px] md:w-auto"
                >
                    <Search
                        aria-hidden
                        className="text-muted-foreground size-5 shrink-0"
                    />
                    <Input
                        type="search"
                        value={typed}
                        maxLength={200}
                        aria-label={t('list.search')}
                        placeholder={t('list.search')}
                        className="h-full min-w-0 flex-1 border-0 bg-transparent px-3 focus-visible:ring-0 md:w-44"
                        onChange={({ target }) => {
                            type(target.value);
                            clearTimeout(timer.current);
                            timer.current = setTimeout(
                                () => filter({ title: target.value.trim() }),
                                300,
                            );
                        }}
                    />
                    <Select
                        value={examCode ?? 'ALL'}
                        onValueChange={(next) =>
                            filter({ exam: next === 'ALL' ? undefined : next })
                        }
                    >
                        <SelectTrigger
                            aria-label={t('list.exam')}
                            className="h-6! rounded-none border-0 border-l bg-transparent py-0 shadow-none focus-visible:underline focus-visible:ring-0"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent align="end">
                            <SelectItem value="ALL">
                                {t('list.allExams')}
                            </SelectItem>
                            {exams.map((code) => (
                                <SelectItem key={code} value={code}>
                                    {code}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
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
                ) : (
                    <Card className="items-center gap-4 px-6 py-12 text-center">
                        <p className="text-lg font-bold">
                            {narrowed ? t('list.noMatch') : t('list.none')}
                        </p>
                        {narrowed && (
                            <Button
                                variant="outline"
                                onClick={() => {
                                    clearTimeout(timer.current);
                                    type('');
                                    router.replace(path, { scroll: false });
                                }}
                            >
                                {t('list.clear')}
                            </Button>
                        )}
                    </Card>
                )}
                {pages > 1 && (
                    <nav
                        aria-label={t('list.pages')}
                        className="flex items-center justify-end gap-3"
                    >
                        <Button
                            variant="outline"
                            size="icon"
                            disabled={!page}
                            aria-label={t('list.previous')}
                            onClick={() => filter({ page: String(page) })}
                        >
                            <ChevronLeft />
                        </Button>
                        <span aria-live="polite" className="tabular-nums">
                            {page + 1} / {pages}
                        </span>
                        <Button
                            variant="outline"
                            size="icon"
                            disabled={page + 1 >= pages}
                            aria-label={t('list.next')}
                            onClick={() => filter({ page: String(page + 2) })}
                        >
                            <ChevronRight />
                        </Button>
                    </nav>
                )}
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
