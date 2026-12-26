'use client';

import {
    Bookmark,
    Ellipsis,
    Flag,
    Heart,
    Lightbulb,
    Pencil,
    Settings2,
    Share2,
    ThumbsUp,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useOpenAccount } from '@/lib/auth/use-account';
import { cn } from '@/lib/utils';
import type { PostSummary, Reaction, Reactions } from '../api/feedback';
import { useChangeForMe, usePostForMe } from '../hooks/use-feedback';
import { useToast } from '../hooks/use-toast';

const ReportDialog = dynamic(() =>
    import('./report-dialog').then((module) => module.ReportDialog),
);

const kinds = [
    ['LIKE', 'like', ThumbsUp],
    ['LOVE', 'love', Heart],
    ['INSIGHTFUL', 'insightful', Lightbulb],
] as const;

/** What a reader can do with an article. The numbers are there for everyone. */
export function PostActions({
    post,
    reactions,
}: {
    post: PostSummary;
    reactions: Reactions;
}) {
    const t = useTranslations('blog');
    const router = useRouter();
    const toast = useToast();
    const account = useOpenAccount();
    const me = usePostForMe(post.id).data;
    const change = useChangeForMe(post.id);
    const [reporting, report] = useState(false);
    // The page counted with the reaction the reader had when it was made.
    const [first, keep] = useState<Reaction | null>();
    if (me && first === undefined) keep(me.reaction);

    const countOf = (type: Reaction, count: number) =>
        me
            ? count - Number(first === type) + Number(me.reaction === type)
            : count;
    const act = (input: Parameters<typeof change.mutate>[0]) => {
        if (account === null) return router.push('/auth/login');
        if (me) change.mutate(input, { onError: toast.error });
    };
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
        <div className="flex flex-wrap items-center gap-2 border-t pt-6">
            <div
                role="group"
                aria-label={t('reactions')}
                className="mr-auto flex flex-wrap gap-2"
            >
                {kinds.map(([type, name, Icon]) => {
                    const chosen = me?.reaction === type;
                    const count = countOf(type, reactions[name]);
                    return (
                        <Button
                            key={type}
                            variant="outline"
                            aria-pressed={chosen}
                            className={cn(
                                'px-4',
                                chosen &&
                                    'border-primary bg-secondary text-secondary-foreground',
                            )}
                            onClick={() =>
                                act({ reaction: chosen ? null : type })
                            }
                        >
                            <Icon
                                aria-hidden
                                className={cn(chosen && 'fill-current')}
                            />
                            <span className="max-sm:sr-only">
                                {t(`reaction.${name}`)}
                            </span>
                            {count > 0 && (
                                <span className="tabular-nums">{count}</span>
                            )}
                        </Button>
                    );
                })}
            </div>
            <Button
                variant="outline"
                size="icon"
                aria-pressed={!!me?.saved}
                aria-label={t('save')}
                title={t('save')}
                className={cn(
                    me?.saved &&
                        'border-primary bg-secondary text-secondary-foreground',
                )}
                onClick={() => act({ saved: !me?.saved })}
            >
                <Bookmark className={cn(me?.saved && 'fill-current')} />
            </Button>
            <Button
                variant="outline"
                size="icon"
                aria-label={t('share')}
                title={t('share')}
                onClick={() => void share()}
            >
                <Share2 />
            </Button>
            {account && me && (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button
                            variant="outline"
                            size="icon"
                            aria-label={t('more')}
                        >
                            <Ellipsis />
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
