'use client';

import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { useOpenAccount } from '@/lib/auth/use-account';
import type { Target } from '../api/comments';
import { CommentsTitle } from './comments-title';

// Visitors cannot read comments, so they do not download what draws them.
const CommentThread = dynamic(
    () => import('./comment-thread').then((module) => module.CommentThread),
    { ssr: false, loading: () => <Skeleton className="h-40 rounded-2xl" /> },
);

/**
 * Comments below an article or a test. Visitors only learn how many there are: the names of those
 * who write stay among people with an account.
 */
export function Comments({
    target,
    count,
}: {
    target: Target;
    /** For visitors, as the page was made. */
    count?: number;
}) {
    const t = useTranslations('blog.comments');
    const account = useOpenAccount();
    if (account) return <CommentThread target={target} />;
    return (
        <section aria-labelledby="comments" className="grid gap-3">
            <CommentsTitle count={count} />
            {account === null && (
                <p className="text-muted-foreground">
                    {t.rich('signIn', {
                        link: (words) => (
                            <Link
                                href="/auth/login"
                                prefetch={false}
                                className="text-brand-text font-extrabold underline underline-offset-4"
                            >
                                {words}
                            </Link>
                        ),
                    })}
                </p>
            )}
        </section>
    );
}
