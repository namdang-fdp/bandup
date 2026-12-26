'use client';

import { Flag, Tags } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Workspace } from '@/components/workspace';
import { useReports } from '../hooks/use-posts';
import { PostRows } from './post-rows';

/** Articles that wait for a decision, and those that had one. */
export function ReviewPosts() {
    const t = useTranslations('blog');
    const reports = useReports(0, 20).data?.meta.total;
    return (
        <Workspace
            title={t('review.title')}
            actions={
                <>
                    <Button variant="outline" asChild>
                        <Link href="/admin/blog/reports">
                            <Flag />
                            {t('reports.title')}
                            {!!reports && (
                                <span className="bg-destructive ml-1 rounded-full px-2 text-sm text-white tabular-nums">
                                    {reports}
                                </span>
                            )}
                        </Link>
                    </Button>
                    <Button variant="outline" asChild>
                        <Link href="/admin/blog/tags">
                            <Tags />
                            {t('tagsAdmin.title')}
                        </Link>
                    </Button>
                </>
            }
        >
            <PostRows
                scope="admin"
                statuses={['IN_REVIEW', 'PUBLISHED', 'REMOVED']}
                defaultStatus="IN_REVIEW"
                renderActions={(post) => (
                    <Button variant="secondary" size="sm" asChild>
                        <Link href={`/admin/blog/${post.id}`}>
                            {t(
                                post.status === 'IN_REVIEW'
                                    ? 'review.read'
                                    : 'review.view',
                            )}
                        </Link>
                    </Button>
                )}
                empty={
                    <Card className="enter items-center gap-4 px-6 py-14 text-center">
                        <Image
                            src="/bu-writing.svg"
                            width={150}
                            height={150}
                            alt=""
                        />
                        <h2 className="text-2xl">{t('review.empty')}</h2>
                        <p className="text-muted-foreground max-w-[52ch] text-pretty">
                            {t('review.emptyText')}
                        </p>
                    </Card>
                }
            />
        </Workspace>
    );
}
