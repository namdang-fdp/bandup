import { useFormatter, useTranslations } from 'next-intl';
import type { PostSummary } from '../api/server';

/** The day an article was published, the same on the server and in every browser. */
export function useDay() {
    const format = useFormatter();
    return (time: string) =>
        format.dateTime(new Date(time), {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            timeZone: 'Asia/Ho_Chi_Minh',
        });
}

/** Who wrote it, when, and how long it takes to read. */
export function PostMeta({
    post,
    named = true,
}: {
    post: Pick<PostSummary, 'authorName' | 'publishedAt' | 'readingMinutes'>;
    /** Off where the name stands beside it. */
    named?: boolean;
}) {
    const t = useTranslations('blog');
    const day = useDay();
    return (
        <>
            {named && `${post.authorName || t('someone')} · `}
            <time dateTime={post.publishedAt}>
                {day(post.publishedAt)}
            </time> · {t('minutes', { count: post.readingMinutes })}
        </>
    );
}
