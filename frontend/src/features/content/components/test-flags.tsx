'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useEffectEvent, useRef } from 'react';
import { FormError } from '@/components/form-error';
import { Pager, useListFilters } from '@/components/list-filters';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Skeleton } from '@/components/ui/skeleton';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import { dismissFlag, resolveFlag, type TestFlag } from '../api/flags';
import { useFlags } from '../hooks/use-flags';
import { useTestAction } from '../hooks/use-tests';
import { useToast } from '../hooks/use-toast';
import { StatusBadge, useTestText } from './test-labels';

const pageSize = 20;

/** Open reports of learners, for reviewers. */
export function TestFlags() {
    const t = useTranslations('content');
    const message = useErrorMessage();
    const filters = useListFilters();
    const { page } = filters;
    const list = useFlags(page, pageSize);
    const box = useRef<HTMLDivElement>(null);
    const flags = list.data?.data ?? [];
    const total = list.data?.meta.total ?? 0;
    // The last report of the last page was closed.
    const beyond = !list.isPlaceholderData && page > 0 && total > 0;
    const toStart = useEffectEvent(() => filters.filter({}));
    const lost = beyond && !flags.length;
    useEffect(() => {
        if (lost) toStart();
    }, [lost]);
    return (
        <Workspace
            title={t('flags.title')}
            back={{ href: '/admin/tests', text: t('review.title') }}
        >
            {/* A closed report takes its buttons along, so the focus needs another place. */}
            <div ref={box} tabIndex={-1} className="grid gap-4 outline-none">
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
                ) : list.isPending || lost ? (
                    <Card aria-busy className="gap-5 px-6">
                        {[0, 1, 2].map((row) => (
                            <Skeleton key={row} className="h-20 rounded-2xl" />
                        ))}
                    </Card>
                ) : flags.length ? (
                    <Card className="block px-5 py-2 md:px-6">
                        <ul className="divide-y">
                            {flags.map((flag) => (
                                <Row
                                    key={flag.id}
                                    flag={flag}
                                    onClosed={() => box.current?.focus()}
                                    onRefused={() => void list.refetch()}
                                />
                            ))}
                        </ul>
                    </Card>
                ) : (
                    <Card className="enter items-center gap-4 px-6 py-14 text-center">
                        <Image
                            src="/bu-writing.svg"
                            width={150}
                            height={150}
                            alt=""
                        />
                        <h2 className="text-2xl">{t('flags.empty')}</h2>
                        <p className="text-muted-foreground max-w-[52ch] text-pretty">
                            {t('flags.emptyText')}
                        </p>
                    </Card>
                )}
                <Pager filters={filters} total={total} size={pageSize} />
            </div>
        </Workspace>
    );
}

function Row({
    flag,
    onClosed,
    onRefused,
}: {
    flag: TestFlag;
    onClosed: () => void;
    /** Somebody else may have been faster. */
    onRefused: () => void;
}) {
    const t = useTranslations('content');
    const text = useTestText();
    const place = useFlagPlace();
    const toast = useToast();
    const { session } = useAccount();
    const resolve = useTestAction(resolveFlag);
    const dismiss = useTestAction(dismissFlag);
    const busy = resolve.isPending || dismiss.isPending;
    const own = flag.testCreatedBy === session.id;
    // Only administrators have this permission, and only they decide about their own.
    const mayClose = !own || session.permissions.includes('user:manage');
    const urgent = ['COPYRIGHT', 'INAPPROPRIATE'].includes(flag.reason);
    const close = (action: typeof resolve, done: 'resolved' | 'dismissed') =>
        action.mutate(flag.id, {
            onSuccess: () => {
                toast.success(done);
                onClosed();
            },
            onError: (error) => {
                toast.error(error);
                onRefused();
            },
        });
    return (
        <li className="grid gap-x-6 gap-y-3 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="grid min-w-0 gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-lg leading-snug font-extrabold">
                        {t(`flags.reasons.${flag.reason}`)}
                    </p>
                    {urgent && (
                        <Badge className="bg-destructive-soft text-foreground h-7 px-3 text-[0.8125rem]">
                            {t('flags.urgent')}
                        </Badge>
                    )}
                    {flag.testStatus !== 'PUBLISHED' && !flag.replaced && (
                        <StatusBadge status={flag.testStatus} />
                    )}
                </div>
                <p className="min-w-0 font-semibold break-words">
                    <Link
                        href={`/admin/tests/${flag.testId}${
                            flag.questionId
                                ? `?question=${flag.questionId}`
                                : ''
                        }`}
                        className="text-brand-text focus-visible:ring-ring/50 rounded-md underline underline-offset-4 outline-none focus-visible:ring-[3px]"
                    >
                        {flag.testTitle} · {place(flag)}
                    </Link>
                </p>
                {flag.packageId && (
                    <p className="min-w-0 text-sm font-semibold break-words">
                        <Link
                            href={`/admin/intake/${flag.packageId}`}
                            className="text-brand-text focus-visible:ring-ring/50 rounded-md underline underline-offset-4 outline-none focus-visible:ring-[3px]"
                        >
                            {t('flags.package', {
                                title: flag.packageTitle ?? '',
                            })}
                        </Link>
                    </p>
                )}
                {flag.note && (
                    <p className="bg-muted rounded-2xl px-4 py-2.5 break-words whitespace-pre-line">
                        {flag.note}
                    </p>
                )}
                <p className="text-muted-foreground text-sm font-semibold">
                    {[
                        `${text.date(flag.createdAt)}, ${text.time(flag.createdAt)}`,
                        flag.replaced && t('flags.replaced'),
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                </p>
            </div>
            {mayClose ? (
                <div className="flex flex-wrap gap-2">
                    <MorphButton
                        size="sm"
                        phase={resolve.isPending ? 'busy' : 'idle'}
                        busyLabel={t('flags.closing')}
                        disabled={busy}
                        onClick={() => close(resolve, 'resolved')}
                    >
                        {t('flags.resolve')}
                    </MorphButton>
                    <MorphButton
                        size="sm"
                        variant="outline"
                        phase={dismiss.isPending ? 'busy' : 'idle'}
                        busyLabel={t('flags.closing')}
                        disabled={busy}
                        onClick={() => close(dismiss, 'dismissed')}
                    >
                        {t('flags.dismiss')}
                    </MorphButton>
                </div>
            ) : (
                <p className="bg-info-soft max-w-60 rounded-2xl px-4 py-2.5 text-sm font-semibold">
                    {t('flags.own')}
                </p>
            )}
        </li>
    );
}

/** "Đọc · Bài đọc 1 · Câu 3", or that the whole test is meant. */
export function useFlagPlace() {
    const t = useTranslations('content');
    const text = useTestText();
    return ({
        partCode,
        questionNumber,
    }: Pick<TestFlag, 'partCode' | 'questionNumber'>) =>
        partCode && questionNumber
            ? `${text.part(partCode)} · ${t('editor.question', { number: questionNumber })}`
            : t('flags.whole');
}
