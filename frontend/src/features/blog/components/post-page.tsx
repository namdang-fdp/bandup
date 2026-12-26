import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import type { Post } from '../api/server';
import { articleId, headingsOf } from '../utils/outline';
import { Comments } from './comments';
import { Contents, ContentsBar } from './contents';
import { OpenMenu } from './open-menu';
import { PostActions } from './post-actions';
import { PostAuthor } from './post-author';
import { NextPost } from './post-card';
import { PostMeta, useDay } from './post-meta';
import { PostReactions } from './post-reactions';
import { RichText } from './rich-text';
import { ViewCounter } from './view-counter';

/**
 * An article. Everything to read is there without a script; the rest joins in the browser.
 *
 * One column of text in the middle of the page and nothing beside it but the contents. How wide the
 * page is depends on the sidebar, so the layout asks the page and not the window.
 */
export function PostPage({ post }: { post: Post }) {
    const t = useTranslations('blog');
    const day = useDay();
    const { summary, content, pictures, viewCount, related } = post;
    const headings = headingsOf(content).filter(({ level }) => level < 4);
    const { cover } = summary;
    const changed = day(summary.updatedAt) !== day(summary.publishedAt);
    const outlined = headings.length > 1;
    return (
        <main className="@container w-full min-w-0 px-4 pt-4 pb-16 md:px-8 md:pt-8">
            <ViewCounter postId={summary.id} />
            <div className="mx-auto grid grid-cols-[minmax(0,44rem)] justify-center gap-x-14 @5xl:grid-cols-[minmax(0,44rem)_13rem] @7xl:grid-cols-[13rem_minmax(0,44rem)_13rem]">
                <div className="flex min-w-0 flex-col gap-7 @7xl:col-start-2">
                    <div className="flex items-center gap-1">
                        <OpenMenu />
                        <Link
                            href="/blog"
                            className="text-brand-text inline-flex items-center gap-2 rounded-full py-1 font-extrabold underline-offset-4 hover:underline"
                        >
                            <ArrowLeft aria-hidden className="size-4" />
                            {t('title')}
                        </Link>
                    </div>
                    <header className="grid gap-5">
                        <h1 className="text-[2.125rem] leading-[1.15] text-balance break-words md:text-5xl md:leading-[1.1]">
                            {summary.title}
                        </h1>
                        {summary.tags.length > 0 && (
                            <ul
                                aria-label={t('tags')}
                                className="flex flex-wrap gap-x-4 gap-y-1 font-bold"
                            >
                                {summary.tags.map(({ slug, name }) => (
                                    <li key={slug}>
                                        <Link
                                            href={`/blog?tag=${slug}`}
                                            className="text-brand-text underline-offset-4 hover:underline"
                                        >
                                            {name}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-y py-3">
                            <PostAuthor
                                postId={summary.id}
                                name={summary.authorName || t('someone')}
                            >
                                <PostMeta post={summary} named={false} />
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
                                    <>
                                        {' '}
                                        · {t('viewCount', { count: viewCount })}
                                    </>
                                )}
                            </PostAuthor>
                            <PostActions
                                post={summary}
                                reactions={post.reactions}
                            />
                        </div>
                    </header>
                    {cover && (
                        // eslint-disable-next-line @next/next/no-img-element -- redirects to a signed link, which the optimizer could not cache
                        <img
                            src={cover.url}
                            width={cover.width}
                            height={cover.height}
                            alt=""
                            fetchPriority="high"
                            className="aspect-[2.4] h-auto w-full rounded-3xl object-cover"
                        />
                    )}
                    {outlined && <ContentsBar headings={headings} />}
                    <article id={articleId}>
                        <RichText content={content} pictures={pictures} />
                    </article>
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t pt-7">
                        <p className="font-heading text-xl font-extrabold">
                            {t('thanks')}
                        </p>
                        <PostReactions
                            postId={summary.id}
                            reactions={post.reactions}
                            words
                        />
                    </div>
                    <div className="mt-5">
                        <Comments
                            target={{ kind: 'post', id: summary.id }}
                            count={summary.commentCount}
                        />
                    </div>
                </div>
                {outlined && (
                    <aside
                        data-scroller
                        className="sticky top-10 mt-12 hidden max-h-[calc(100dvh-5rem)] [scrollbar-width:none] self-start overflow-y-auto overscroll-contain @5xl:block"
                    >
                        <Contents headings={headings} />
                    </aside>
                )}
            </div>
            {related.length > 0 && (
                <section
                    aria-labelledby="related"
                    className="mx-auto mt-16 max-w-6xl border-t pt-10"
                >
                    <h2 id="related" className="mb-6 text-2xl">
                        {t('related')}
                    </h2>
                    <ul className="grid gap-x-6 gap-y-10 @2xl:grid-cols-2 @5xl:grid-cols-3">
                        {related.map((other) => (
                            <li key={other.id}>
                                <NextPost post={other} />
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </main>
    );
}
