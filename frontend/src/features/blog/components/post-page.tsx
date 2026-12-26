import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { Post } from '../api/server';
import { headingsOf, type Heading } from '../utils/outline';
import { Comments } from './comments';
import { OpenMenu } from './open-menu';
import { PostActions } from './post-actions';
import { PostAuthor } from './post-author';
import { PostMeta, useDay } from './post-meta';
import { RichText } from './rich-text';
import { ViewCounter } from './view-counter';

/** An article. Everything to read is there without a script; the rest joins in the browser. */
export function PostPage({ post }: { post: Post }) {
    const t = useTranslations('blog');
    const day = useDay();
    const { summary, content, pictures, viewCount, related } = post;
    const headings = headingsOf(content).filter(({ level }) => level < 4);
    const { cover } = summary;
    const changed = day(summary.updatedAt) !== day(summary.publishedAt);
    return (
        <main className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-4 pb-12 md:px-8 md:pt-8">
            <ViewCounter postId={summary.id} />
            <div className="mb-6 flex items-center gap-1">
                <OpenMenu />
                <Link
                    href="/blog"
                    className="text-brand-text inline-flex items-center gap-2 rounded-full py-1 font-extrabold underline-offset-4 hover:underline"
                >
                    <ArrowLeft aria-hidden className="size-4" />
                    {t('title')}
                </Link>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_18.75rem]">
                <article className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6">
                    <header className="grid justify-items-start gap-4">
                        {summary.tags.length > 0 && (
                            <ul
                                aria-label={t('tags')}
                                className="flex flex-wrap gap-2"
                            >
                                {summary.tags.map(({ slug, name }) => (
                                    <li key={slug}>
                                        <Badge
                                            variant="secondary"
                                            className="px-3 py-1 text-[0.8125rem]"
                                            asChild
                                        >
                                            <Link href={`/blog?tag=${slug}`}>
                                                {name}
                                            </Link>
                                        </Badge>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <h1 className="text-3xl leading-tight text-balance break-words md:text-[2.625rem]">
                            {summary.title}
                        </h1>
                        <PostAuthor
                            postId={summary.id}
                            name={summary.authorName}
                        >
                            <PostMeta post={summary} />
                            {changed && (
                                <>
                                    {' '}
                                    ·{' '}
                                    {t('updated', {
                                        day: day(summary.updatedAt),
                                    })}
                                </>
                            )}
                            {viewCount > 0 && (
                                <> · {t('viewCount', { count: viewCount })}</>
                            )}
                        </PostAuthor>
                    </header>
                    {cover && (
                        // eslint-disable-next-line @next/next/no-img-element -- redirects to a signed link, which the optimizer could not cache
                        <img
                            src={cover.url}
                            width={cover.width}
                            height={cover.height}
                            alt=""
                            fetchPriority="high"
                            className="aspect-[1.91] h-auto w-full rounded-3xl object-cover"
                        />
                    )}
                    {headings.length > 1 && (
                        <details className="bg-card rounded-3xl px-5 py-4 shadow-sm lg:hidden">
                            <summary className="font-heading cursor-pointer text-lg font-extrabold">
                                {t('contents')}
                            </summary>
                            <Contents headings={headings} />
                        </details>
                    )}
                    <RichText content={content} pictures={pictures} />
                    <PostActions post={summary} reactions={post.reactions} />
                </article>
                <aside className="grid content-start gap-6 lg:row-span-2">
                    {headings.length > 1 && (
                        <Card className="gap-2 px-6 max-lg:hidden">
                            <h2 className="text-xl">{t('contents')}</h2>
                            <Contents headings={headings} />
                        </Card>
                    )}
                    {related.length > 0 && (
                        <Card className="gap-3 px-6">
                            <h2 className="text-xl">{t('related')}</h2>
                            <ul className="grid gap-3">
                                {related.map((other) => (
                                    <li key={other.id}>
                                        <Link
                                            href={`/blog/${other.slug}`}
                                            prefetch={false}
                                            className="font-bold break-words underline-offset-4 hover:underline"
                                        >
                                            {other.title}
                                        </Link>
                                        <p className="text-muted-foreground text-sm">
                                            <PostMeta post={other} />
                                        </p>
                                    </li>
                                ))}
                            </ul>
                        </Card>
                    )}
                </aside>
                <div className="min-w-0">
                    <Comments
                        target={{ kind: 'post', id: summary.id }}
                        count={summary.commentCount}
                    />
                </div>
            </div>
        </main>
    );
}

function Contents({ headings }: { headings: Heading[] }) {
    const t = useTranslations('blog');
    return (
        <nav aria-label={t('contents')}>
            <ol className="mt-2 grid gap-2">
                {headings.map(({ id, text, level }) => (
                    <li key={id} className={level > 2 ? 'pl-4' : undefined}>
                        <a
                            href={`#${id}`}
                            className="text-brand-text break-words underline-offset-4 hover:underline"
                        >
                            {text}
                        </a>
                    </li>
                ))}
            </ol>
        </nav>
    );
}
