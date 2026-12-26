import { ArrowUpRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { getPosts, type PostSummary } from '../api/server';
import { PostMeta } from './post-meta';

const shown = 3;

/**
 * The newest articles on the home page, those a reviewer picked first. Nothing at all while there
 * are none, or when Spring does not answer: the home page stands on its own.
 */
export async function BlogShelf() {
    const lists = await Promise.all([
        getPosts({ featured: true }),
        getPosts({}),
    ]).catch(() => []);
    const posts = [
        ...new Map(
            lists.flatMap((list) => list.posts).map((post) => [post.id, post]),
        ).values(),
    ].slice(0, shown);
    return posts.length > 0 && <Shelf posts={posts} />;
}

export function Shelf({ posts }: { posts: PostSummary[] }) {
    const t = useTranslations('landing.blog');
    return (
        <section className="shelf" aria-labelledby="shelf">
            <div className="wrap">
                <div className="shelf-top">
                    <div>
                        <h2 id="shelf">{t('title')}</h2>
                        <p className="lead">{t('lead')}</p>
                    </div>
                    <Link href="/blog" prefetch={false} className="sign">
                        {t('all')}
                        <ArrowUpRight aria-hidden />
                    </Link>
                </div>
                <ul>
                    {posts.map((post) => (
                        <li key={post.id}>
                            <div className="shelf-cover">
                                {post.cover ? (
                                    // eslint-disable-next-line @next/next/no-img-element -- redirects to a signed link, which the optimizer could not cache
                                    <img
                                        src={post.cover.url}
                                        width={post.cover.width}
                                        height={post.cover.height}
                                        alt=""
                                        loading="lazy"
                                    />
                                ) : (
                                    <Image
                                        src="/bu-writing.svg"
                                        width={150}
                                        height={150}
                                        alt=""
                                        unoptimized
                                        className="bu"
                                    />
                                )}
                            </div>
                            <h3>
                                <Link
                                    href={`/blog/${post.slug}`}
                                    prefetch={false}
                                >
                                    {post.title}
                                </Link>
                            </h3>
                            <p className="shelf-meta">
                                <PostMeta post={post} />
                            </p>
                        </li>
                    ))}
                </ul>
            </div>
        </section>
    );
}
