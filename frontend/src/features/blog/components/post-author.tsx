'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { LearnerAvatar } from '@/components/learner-avatar';
import { getPostForMe } from '../api/feedback';
import { usePostForMe } from '../hooks/use-feedback';

/**
 * Who wrote the article. Visitors get the name only; readers with an account also see the picture
 * and the way to the author's page, if the author shows it.
 */
export function PostAuthor({
    postId,
    name,
    children,
}: {
    postId: string;
    name: string;
    children: ReactNode;
}) {
    const author = usePostForMe(postId).data?.author;
    const face = (
        <LearnerAvatar
            // Until the id is known the face follows the name.
            id={author?.id ?? name}
            url={author?.avatarUrl ?? null}
            read={() => getPostForMe(postId).then((me) => me.author.avatarUrl)}
            size={36}
            className="size-9 shrink-0"
        />
    );
    return (
        <div className="flex items-center gap-3">
            {author?.handle ? (
                <Link
                    href={`/u/${author.handle}`}
                    aria-label={name}
                    className="shrink-0 rounded-full"
                >
                    {face}
                </Link>
            ) : (
                face
            )}
            <p className="text-muted-foreground min-w-0 text-sm break-words">
                {children}
            </p>
        </div>
    );
}
