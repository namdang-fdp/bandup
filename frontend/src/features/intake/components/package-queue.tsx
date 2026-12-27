'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useExamText } from '@/components/exam/exam-labels';
import { Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import type { ReviewPackageSummary } from '../api/packages';
import { useReviewPackages } from '../hooks/use-packages';

const pageSize = 20;

/** Packages that ask to be published, for reviewers. */
export function PackageQueue() {
    const t = useTranslations('intake.review');
    const filters = useListFilters();
    const list = useReviewPackages(filters.page, pageSize);
    return (
        <Workspace title={t('title')} description={t('text')}>
            <ListState query={list}>
                {({ data, meta }) =>
                    data.length ? (
                        <>
                            <Card className="block px-5 py-2 md:px-6">
                                <ul className="divide-y">
                                    {data.map((sent) => (
                                        <Row key={sent.id} sent={sent} />
                                    ))}
                                </ul>
                            </Card>
                            <Pager
                                filters={filters}
                                total={meta.total}
                                size={pageSize}
                            />
                        </>
                    ) : (
                        <Card className="enter items-center gap-4 px-6 py-14 text-center">
                            <h2 className="text-2xl">{t('emptyTitle')}</h2>
                            <p className="text-muted-foreground max-w-[52ch] text-pretty">
                                {t('emptyText')}
                            </p>
                        </Card>
                    )
                }
            </ListState>
        </Workspace>
    );
}

function Row({ sent }: { sent: ReviewPackageSummary }) {
    const t = useTranslations('intake');
    const kind = useTranslations('content.source');
    const content = useTranslations('content');
    const text = useExamText();
    const counts = [
        [sent.pending, t('processing'), 'bg-info-soft text-info'],
        [
            sent.needsReview,
            t('review.needsReview', { count: sent.needsReview }),
            'bg-warning-soft text-foreground',
        ],
        [
            sent.passed,
            t('review.passed', { count: sent.passed }),
            'bg-info-soft text-info',
        ],
        [
            sent.published,
            t('review.published', { count: sent.published }),
            'bg-success-soft text-success',
        ],
        [
            sent.rejected,
            t('broken', { count: sent.rejected }),
            'bg-destructive-soft text-foreground',
        ],
    ] as const;
    return (
        <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-4">
            <div className="min-w-0 flex-1 basis-64">
                <Link
                    href={`/admin/intake/${sent.id}`}
                    className="hover:text-brand-text focus-visible:ring-ring/50 rounded-md text-lg leading-snug font-extrabold break-words outline-none focus-visible:ring-[3px]"
                >
                    {sent.title}
                </Link>
                <p className="text-muted-foreground text-sm font-semibold break-words">
                    {[
                        t('items', { count: sent.total }),
                        `${kind(sent.source.kind)}: ${sent.source.name}`,
                        sent.senderName ?? content('unknownUser'),
                        `${text.date(sent.createdAt)} ${text.time(sent.createdAt)}`,
                    ].join(' · ')}
                </p>
            </div>
            <div className="flex flex-wrap gap-2">
                {counts.map(
                    ([count, words, tone]) =>
                        count > 0 && (
                            <Badge
                                key={words}
                                className={`h-7 px-3 text-[0.8125rem] ${tone}`}
                            >
                                {words}
                            </Badge>
                        ),
                )}
            </div>
        </li>
    );
}
