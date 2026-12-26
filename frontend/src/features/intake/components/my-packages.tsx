'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useExamText } from '@/components/exam/exam-labels';
import { Pager, useListFilters } from '@/components/list-filters';
import { ListState } from '@/components/list-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import type { PackageSummary } from '../api/packages';
import { usePackages } from '../hooks/use-packages';

const pageSize = 20;

/** What my scripts and agents sent. */
export function MyPackages() {
    const t = useTranslations('intake');
    const filters = useListFilters();
    const list = usePackages(filters.page, pageSize);
    return (
        <Workspace
            title={t('mine.title')}
            description={t('mine.text')}
            back={{ href: '/account/tokens', text: t('mine.toTokens') }}
        >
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
                            <h2 className="text-2xl">{t('mine.emptyTitle')}</h2>
                            <p className="text-muted-foreground max-w-[52ch] text-pretty">
                                {t('mine.emptyText')}
                            </p>
                            <Button asChild>
                                <Link href="/account/tokens">
                                    {t('mine.toTokens')}
                                </Link>
                            </Button>
                        </Card>
                    )
                }
            </ListState>
        </Workspace>
    );
}

function Row({ sent }: { sent: PackageSummary }) {
    const t = useTranslations('intake');
    const text = useExamText();
    return (
        <li className="flex flex-wrap items-center gap-3 py-4">
            <div className="min-w-0 flex-1 basis-48">
                <Link
                    href={`/my/packages/${sent.id}`}
                    className="hover:text-brand-text focus-visible:ring-ring/50 rounded-md text-lg leading-snug font-extrabold break-words outline-none focus-visible:ring-[3px]"
                >
                    {sent.title}
                </Link>
                <p className="text-muted-foreground text-sm font-semibold">
                    {[
                        t('items', { count: sent.total }),
                        `${text.date(sent.createdAt)} ${text.time(sent.createdAt)}`,
                        t(sent.submit ? 'mine.submitted' : 'mine.kept'),
                    ].join(' · ')}
                </p>
            </div>
            {sent.pending > 0 && (
                <Badge className="bg-info-soft text-info h-7 px-3 text-[0.8125rem]">
                    {t('processing')}
                </Badge>
            )}
            {sent.rejected > 0 && (
                <Badge className="bg-destructive-soft text-foreground h-7 px-3 text-[0.8125rem]">
                    {t('broken', { count: sent.rejected })}
                </Badge>
            )}
        </li>
    );
}
