'use client';

import { useTranslations } from 'next-intl';
import { usePostsOf } from '../hooks/use-feedback';
import { PostCard } from './post-card';

/** The latest public articles of one learner. Nothing without any. */
export function PostsOf({ authorId }: { authorId: string }) {
    const t = useTranslations('blog');
    const posts = usePostsOf(authorId, 6).data?.data;
    if (!posts?.length) return null;
    return (
        <section aria-labelledby="posts" className="grid gap-4">
            <h2 id="posts" className="text-2xl">
                {t('postsOf')}
            </h2>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {posts.map((post) => (
                    <li key={post.id} className="grid min-w-0">
                        <PostCard post={post} />
                    </li>
                ))}
            </ul>
        </section>
    );
}
