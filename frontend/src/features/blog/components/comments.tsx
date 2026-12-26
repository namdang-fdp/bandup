'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { useOpenAccount } from '@/lib/auth/use-account';
import type { Target } from '../api/comments';
import { CommentsTitle } from './comments-title';

const CommentThread = dynamic(
    () => import('./comment-thread').then((module) => module.CommentThread),
    { ssr: false, loading: () => <Skeleton className="h-40 rounded-2xl" /> },
);

/**
 * Comments below an article or a test. They load when the reader comes near them, so an article
 * that is only opened costs no more than itself.
 */
export function Comments({
    target,
    count,
}: {
    target: Target;
    /** As the page was made. */
    count?: number;
}) {
    const account = useOpenAccount();
    const [near, come] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const sight = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) come(true);
            },
            { rootMargin: '800px' },
        );
        sight.observe(box.current!);
        return () => sight.disconnect();
    }, []);
    return (
        <div ref={box}>
            {near && account !== undefined ? (
                <CommentThread target={target} count={count} />
            ) : (
                <CommentsTitle count={count} />
            )}
        </div>
    );
}
