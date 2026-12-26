'use client';

import {
    Bookmark,
    Ellipsis,
    Flag,
    MessageCircle,
    Pencil,
    Settings2,
    Share2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { PostSummary, Reactions } from '../api/feedback';
import { usePostActions } from '../hooks/use-post-actions';
import { useToast } from '../hooks/use-toast';
import { PostReactions } from './post-reactions';

const ReportDialog = dynamic(() =>
    import('./report-dialog').then((module) => module.ReportDialog),
);

/** Everything a reader can do with an article, in one row. The numbers are there for everyone. */
export function PostActions({
    post,
    reactions,
}: {
    post: PostSummary;
    reactions: Reactions;
}) {
    const t = useTranslations('blog');
    const toast = useToast();
    const { me, account, act } = usePostActions(post.id);
    const [reporting, report] = useState(false);
    async function share() {
        const url = `${location.origin}/blog/${post.slug}`;
        try {
            // A phone shows its own list of apps.
            if (navigator.share)
                await navigator.share({ title: post.title, url });
            else {
                await navigator.clipboard.writeText(url);
                toast.success('copied');
            }
        } catch {
            // Closing that list is no error.
        }
    }
    return (
        <div className="flex items-center gap-2 max-sm:w-full">
            <PostReactions postId={post.id} reactions={reactions} />
            <a
                href="#comments"
                aria-label={t('toComments', { count: post.commentCount })}
                title={t('comments.title')}
                className="bg-info-soft text-info focus-visible:ring-ring/50 hover:bg-info/15 mr-auto inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-full px-3 font-extrabold transition-colors outline-none focus-visible:ring-[3px]"
            >
                <MessageCircle aria-hidden className="size-5" />
                {post.commentCount > 0 && (
                    <span className="tabular-nums">{post.commentCount}</span>
                )}
            </a>
            <Button
                variant="ghost"
                size="icon"
                aria-pressed={!!me?.saved}
                aria-label={t('save')}
                title={t('save')}
                className={cn(me?.saved && 'text-brand-text')}
                onClick={() => act({ saved: !me?.saved })}
            >
                <Bookmark
                    className={cn('size-5', me?.saved && 'fill-current')}
                />
            </Button>
            <Button
                variant="ghost"
                size="icon"
                aria-label={t('share')}
                title={t('share')}
                onClick={() => void share()}
            >
                <Share2 className="size-5" />
            </Button>
            {account && me && (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={t('more')}
                        >
                            <Ellipsis className="size-5" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        {me.own ? (
                            <DropdownMenuItem asChild>
                                <Link href={`/my/posts/${post.id}`}>
                                    <Pencil />
                                    {t('edit')}
                                </Link>
                            </DropdownMenuItem>
                        ) : (
                            <DropdownMenuItem onSelect={() => report(true)}>
                                <Flag />
                                {t('report.open')}
                            </DropdownMenuItem>
                        )}
                        {account.session.permissions.includes(
                            'blog:review',
                        ) && (
                            <DropdownMenuItem asChild>
                                <Link href={`/admin/blog/${post.id}`}>
                                    <Settings2 />
                                    {t('manage')}
                                </Link>
                            </DropdownMenuItem>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
            {reporting && (
                <ReportDialog
                    target={{ kind: 'post', id: post.id }}
                    onClose={() => report(false)}
                />
            )}
        </div>
    );
}
