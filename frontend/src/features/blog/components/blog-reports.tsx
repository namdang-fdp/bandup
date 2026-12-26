'use client';

import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { useRef } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MorphButton } from '@/components/ui/morph-button';
import { Workspace } from '@/components/workspace';
import { useAccount } from '@/lib/auth/use-account';
import { hideComment } from '../api/comments';
import { closeReport, type Report } from '../api/posts';
import { usePostAction, useReports } from '../hooks/use-posts';
import { useToast } from '../hooks/use-toast';

const size = 20;

/** What readers reported, oldest first. */
export function BlogReports() {
    const t = useTranslations('blog');
    const filters = useListFilters();
    const list = useReports(filters.page, size);
    const box = useRef<HTMLDivElement>(null);
    return (
        <Workspace
            title={t('reports.title')}
            back={{ href: '/admin/blog', text: t('review.title') }}
        >
            {/* A closed report takes its buttons along, so the focus needs another place. */}
            <div ref={box} tabIndex={-1} className="grid gap-4 outline-none">
                <ListState query={list}>
                    {({ data, meta }) =>
                        data.length ? (
                            <>
                                <Card className="block px-5 py-2 md:px-6">
                                    <ul className="divide-y">
                                        {data.map((report) => (
                                            <Row
                                                key={report.id}
                                                report={report}
                                                onClosed={() =>
                                                    box.current?.focus()
                                                }
                                                onRefused={() =>
                                                    void list.refetch()
                                                }
                                            />
                                        ))}
                                    </ul>
                                </Card>
                                <Pager
                                    filters={filters}
                                    total={meta.total}
                                    size={size}
                                />
                            </>
                        ) : (
                            <Card className="enter items-center gap-4 px-6 py-14 text-center">
                                <Image
                                    src="/bu-writing.svg"
                                    width={150}
                                    height={150}
                                    alt=""
                                />
                                <h2 className="text-2xl">
                                    {t('reports.empty')}
                                </h2>
                                <p className="text-muted-foreground max-w-[52ch] text-pretty">
                                    {t('reports.emptyText')}
                                </p>
                                {filters.page > 0 && (
                                    <Button
                                        variant="outline"
                                        onClick={() => filters.filter({})}
                                    >
                                        {t('reports.first')}
                                    </Button>
                                )}
                            </Card>
                        )
                    }
                </ListState>
            </div>
        </Workspace>
    );
}

function Row({
    report,
    onClosed,
    onRefused,
}: {
    report: Report;
    onClosed: () => void;
    /** Somebody else may have been faster. */
    onRefused: () => void;
}) {
    const t = useTranslations('blog');
    const text = useExamText();
    const toast = useToast();
    const { session } = useAccount();
    const close = usePostAction(closeReport);
    const hide = usePostAction((id: string) => hideComment(id, true));
    const busy = close.isPending || hide.isPending;
    // Only administrators have this permission, and only they decide about their own.
    const mayClose =
        report.authorId !== session.id ||
        session.permissions.includes('user:manage');
    const { comment } = report;
    const urgent = ['OFFENSIVE', 'COPYRIGHT', 'PRIVATE_INFO'].includes(
        report.reason,
    );
    const done = (name: 'reportResolved' | 'reportDismissed' | 'hidden') => ({
        onSuccess: () => {
            toast.success(name);
            onClosed();
        },
        onError: (error: unknown) => {
            toast.error(error);
            onRefused();
        },
    });
    const phase = (as: 'resolve' | 'dismiss') =>
        close.isPending && close.variables.as === as ? 'busy' : 'idle';
    const place = `${t(
        comment
            ? report.testId
                ? 'reports.testComment'
                : 'reports.comment'
            : 'reports.post',
    )} “${report.title}”`;
    return (
        <li className="grid gap-x-6 gap-y-3 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
            <div className="grid min-w-0 gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-lg leading-snug font-extrabold">
                        {t(`report.reason.${report.reason}`)}
                    </p>
                    {urgent && (
                        <Badge className="bg-destructive-soft text-foreground h-7 px-3 text-[0.8125rem]">
                            {t('reports.urgent')}
                        </Badge>
                    )}
                </div>
                <p className="min-w-0 font-semibold break-words">
                    {report.postId ? (
                        <Link
                            href={
                                comment && report.postSlug
                                    ? `/blog/${report.postSlug}#comments`
                                    : `/admin/blog/${report.postId}`
                            }
                            className="text-brand-text focus-visible:ring-ring/50 rounded-md underline underline-offset-4 outline-none focus-visible:ring-[3px]"
                        >
                            {place}
                        </Link>
                    ) : (
                        place
                    )}
                </p>
                {comment && (
                    <blockquote className="border-brand border-l-4 pl-4 break-words whitespace-pre-line">
                        {comment.text}
                    </blockquote>
                )}
                {report.note && (
                    <p className="bg-muted rounded-2xl px-4 py-2.5 break-words whitespace-pre-line">
                        {report.note}
                    </p>
                )}
                <p className="text-muted-foreground text-sm font-semibold break-words">
                    {`${text.date(report.createdAt)}, ${text.time(report.createdAt)} · `}
                    {t('reports.by', {
                        author: report.authorName || t('someone'),
                    })}
                </p>
            </div>
            {mayClose ? (
                <div className="flex flex-wrap gap-2">
                    {comment && (
                        <MorphButton
                            size="sm"
                            phase={hide.isPending ? 'busy' : 'idle'}
                            busyLabel={t('reports.closing')}
                            disabled={busy}
                            onClick={() =>
                                hide.mutate(comment.id, done('hidden'))
                            }
                        >
                            {t('comments.hide')}
                        </MorphButton>
                    )}
                    <MorphButton
                        size="sm"
                        variant={comment ? 'outline' : 'default'}
                        phase={phase('resolve')}
                        busyLabel={t('reports.closing')}
                        disabled={busy}
                        onClick={() =>
                            close.mutate(
                                { id: report.id, as: 'resolve' },
                                done('reportResolved'),
                            )
                        }
                    >
                        {t('reports.resolve')}
                    </MorphButton>
                    <MorphButton
                        size="sm"
                        variant="outline"
                        phase={phase('dismiss')}
                        busyLabel={t('reports.closing')}
                        disabled={busy}
                        onClick={() =>
                            close.mutate(
                                { id: report.id, as: 'dismiss' },
                                done('reportDismissed'),
                            )
                        }
                    >
                        {t('reports.dismiss')}
                    </MorphButton>
                </div>
            ) : (
                <p className="bg-info-soft max-w-60 rounded-2xl px-4 py-2.5 text-sm font-semibold">
                    {t('reports.own')}
                </p>
            )}
        </li>
    );
}
