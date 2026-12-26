'use client';

import {
    Eye,
    Heart,
    MessageCircle,
    Star,
    MessageSquareOff,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useExamText } from '@/components/exam/exam-labels';
import { FormError } from '@/components/form-error';
import { known, Pager, useListFilters } from '@/components/list-filters';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useErrorMessage } from '@/lib/hooks/use-error-message';
import type { MyPost, PostStatus, Scope } from '../api/posts';
import { usePosts } from '../hooks/use-posts';
import { isReturned, openNote, PostBadge, ReviewerNote } from './post-labels';

export const pageSize = 20;

/** Articles of an author, or those reviewers may see, with their filters. */
export function PostRows({
    scope,
    statuses,
    defaultStatus,
    renderActions,
    empty,
}: {
    scope: Scope;
    statuses: PostStatus[];
    /** Without one the list starts with every status. */
    defaultStatus?: PostStatus;
    renderActions: (post: MyPost) => ReactNode;
    /** Shown while there is no article at all, or none with the default status. */
    empty: ReactNode;
}) {
    const t = useTranslations('blog');
    const message = useErrorMessage();
    const filters = useListFilters();
    const { params, title, page, filter } = filters;
    const status = known(params.get('status'), statuses) ?? defaultStatus;
    const list = usePosts(scope, {
        status,
        title: (scope === 'admin' && title.slice(0, 150)) || undefined,
        page,
        size: pageSize,
    });
    const posts = list.data?.data ?? [];
    const total = list.data?.meta.total ?? 0;
    const narrowed = !!(title || params.get('status') || page);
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
                <TabsList aria-label={t('rows.status')}>
                    {!defaultStatus && (
                        <TabsTrigger value="ALL">{t('list.all')}</TabsTrigger>
                    )}
                    {statuses.map((code) => (
                        <TabsTrigger key={code} value={code}>
                            {t(`status.${code}`)}
                        </TabsTrigger>
                    ))}
                </TabsList>
                {scope === 'admin' && (
                    <Input
                        type="search"
                        value={filters.typed}
                        maxLength={150}
                        aria-label={t('rows.search')}
                        placeholder={t('rows.search')}
                        className="w-full md:w-64"
                        onChange={({ target }) => filters.search(target.value)}
                    />
                )}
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
                ) : posts.length ? (
                    <Card
                        aria-busy={list.isPlaceholderData}
                        className="block px-5 py-2 transition-opacity aria-busy:opacity-60 md:px-6"
                    >
                        <ul className="divide-y">
                            {posts.map((post) => (
                                <Row key={post.id} scope={scope} post={post}>
                                    {renderActions(post)}
                                </Row>
                            ))}
                        </ul>
                    </Card>
                ) : !narrowed ? (
                    empty
                ) : (
                    <Card className="items-center gap-4 px-6 py-12 text-center">
                        <p className="text-lg font-bold">{t('rows.noMatch')}</p>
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
    post,
    children,
}: {
    scope: Scope;
    post: MyPost;
    children: ReactNode;
}) {
    const t = useTranslations('blog');
    const text = useExamText();
    const note = scope === 'my' ? openNote(post.lastStep) : null;
    const counts = [
        [Eye, post.viewCount, 'viewCount'],
        [Heart, post.reactionCount, 'reactionCount'],
        [MessageCircle, post.commentCount, 'commentCount'],
    ] as const;
    return (
        <li className="flex flex-col gap-3 py-4 md:flex-row md:items-center">
            <div className="grid min-w-0 flex-1 gap-1">
                <Link
                    href={
                        scope === 'my'
                            ? `/my/posts/${post.id}`
                            : `/admin/blog/${post.id}`
                    }
                    className="hover:text-brand-text focus-visible:ring-ring/50 w-fit rounded-md text-lg leading-snug font-extrabold break-words outline-none focus-visible:ring-[3px]"
                >
                    {post.title || t('editor.untitled')}
                </Link>
                <p className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold">
                    <span>
                        {scope === 'admin' &&
                            `${post.authorName || t('someone')} · `}
                        {t('rows.changedOn', {
                            date: `${text.date(post.updatedAt)} ${text.time(post.updatedAt)}`,
                        })}
                    </span>
                    {(post.published || post.viewCount > 0) &&
                        counts.map(([Icon, count, label]) => (
                            <span
                                key={label}
                                className="inline-flex items-center gap-1"
                            >
                                <Icon aria-hidden className="size-4" />
                                <span aria-hidden>{count}</span>
                                <span className="sr-only">
                                    {t(label, { count })}
                                </span>
                            </span>
                        ))}
                </p>
                {note && (
                    <div className="mt-1">
                        <ReviewerNote step={note} />
                    </div>
                )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
                {post.featured && (
                    <Badge variant="secondary">
                        <Star aria-hidden />
                        {t('featured')}
                    </Badge>
                )}
                {post.commentsLocked && (
                    <Badge variant="outline">
                        <MessageSquareOff aria-hidden />
                        {t('locked')}
                    </Badge>
                )}
                {post.visibility === 'ONLY_ME' && (
                    <Badge variant="outline">{t('onlyMe')}</Badge>
                )}
                {post.published && post.status !== 'PUBLISHED' && (
                    <Badge variant="outline">{t('stillPublic')}</Badge>
                )}
                <PostBadge
                    status={post.status}
                    returned={scope === 'my' && isReturned(post)}
                />
                {children}
            </div>
        </li>
    );
}
