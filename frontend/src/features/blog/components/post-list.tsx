import { ChevronLeft, ChevronRight, Search, SquarePen } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import Link from 'next/link';
import { badgeVariants } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { pageSize, type PostSummary, type Tag } from '../api/server';
import { OpenMenu } from './open-menu';
import { FeaturedPost, PostCard } from './post-card';

type Filter = { tag: string; q: string; page: number };

const address = (filter: Partial<Filter>) => {
    const query = new URLSearchParams({
        ...(filter.tag && { tag: filter.tag }),
        ...(filter.q && { q: filter.q }),
        ...(filter.page && { page: String(filter.page + 1) }),
    });
    return query.size ? `/blog?${query}` : '/blog';
};

/** Every public article. Searching, filtering and turning pages are links, so they need no script. */
export function PostList({
    featured,
    posts,
    total,
    tags,
    filter,
    signedIn,
}: {
    featured: PostSummary[];
    posts: PostSummary[];
    total: number;
    tags: Tag[];
    filter: Filter;
    signedIn: boolean;
}) {
    const t = useTranslations('blog');
    const pages = Math.ceil(total / pageSize);
    const used = tags.filter((tag) => tag.posts || tag.slug === filter.tag);
    const narrowed = filter.tag || filter.q;
    const [first, ...others] = featured;
    return (
        <main className="mx-auto grid w-full max-w-6xl min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6 px-4 pt-4 pb-12 md:px-8 md:pt-8">
            <header className="flex flex-wrap items-center gap-3">
                <OpenMenu />
                <h1 className="mr-auto text-3xl md:text-4xl">{t('title')}</h1>
                <form
                    role="search"
                    action="/blog"
                    className="bg-card border-input focus-within:ring-ring/50 flex h-11 items-center rounded-full border-2 pl-4 focus-within:ring-[3px] max-md:order-last max-md:w-full md:w-64"
                >
                    <Search
                        aria-hidden
                        className="text-muted-foreground size-5 shrink-0"
                    />
                    {filter.tag && (
                        <input type="hidden" name="tag" value={filter.tag} />
                    )}
                    <input
                        // The address changes without a new page, so the field must follow it.
                        key={filter.q}
                        type="search"
                        name="q"
                        defaultValue={filter.q}
                        maxLength={100}
                        aria-label={t('list.search')}
                        placeholder={t('list.search')}
                        className="placeholder:text-muted-foreground h-full min-w-0 flex-1 rounded-full bg-transparent px-3 outline-none"
                    />
                </form>
                <Button asChild>
                    <Link
                        href={signedIn ? '/my/posts' : '/auth/login'}
                        prefetch={false}
                    >
                        <SquarePen />
                        {t('write')}
                    </Link>
                </Button>
            </header>

            {used.length > 0 && (
                <nav aria-label={t('list.tags')}>
                    <ul className="flex flex-wrap gap-2">
                        {[{ slug: '', name: t('list.all') }, ...used].map(
                            ({ slug, name }) => (
                                <li key={slug}>
                                    <Link
                                        href={address({
                                            tag: slug,
                                            q: filter.q,
                                        })}
                                        aria-current={
                                            slug === filter.tag
                                                ? 'page'
                                                : undefined
                                        }
                                        className={cn(
                                            badgeVariants({
                                                variant:
                                                    slug === filter.tag
                                                        ? 'default'
                                                        : 'outline',
                                            }),
                                            'border-2 px-3.5 py-1.5 text-sm',
                                            slug !== filter.tag && 'bg-card',
                                        )}
                                    >
                                        {name}
                                    </Link>
                                </li>
                            ),
                        )}
                    </ul>
                </nav>
            )}

            {filter.q && (
                <p role="status" className="text-muted-foreground">
                    {t('list.found', { count: total, q: filter.q })}
                </p>
            )}
            {first && <FeaturedPost post={first} />}
            {posts.length + others.length > 0 ? (
                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {[...others, ...posts].map((post) => (
                        <li key={post.id} className="grid min-w-0">
                            <PostCard post={post} />
                        </li>
                    ))}
                </ul>
            ) : (
                !first && (
                    <Card className="items-center gap-4 px-6 py-14 text-center">
                        <Image
                            src={narrowed ? '/bu-wow.svg' : '/bu-writing.svg'}
                            width={150}
                            height={150}
                            alt=""
                        />
                        <h2 className="text-2xl">
                            {t(narrowed ? 'list.noMatch' : 'list.empty')}
                        </h2>
                        {narrowed ? (
                            <Button variant="outline" asChild>
                                <Link href="/blog">{t('list.clear')}</Link>
                            </Button>
                        ) : (
                            <p className="text-muted-foreground max-w-[52ch] text-pretty">
                                {t('list.emptyText')}
                            </p>
                        )}
                    </Card>
                )
            )}

            {pages > 1 && (
                <nav
                    aria-label={t('list.pages')}
                    className="flex items-center justify-center gap-4"
                >
                    <PageLink
                        to={
                            filter.page > 0 &&
                            address({ ...filter, page: filter.page - 1 })
                        }
                        label={t('list.previous')}
                    >
                        <ChevronLeft />
                    </PageLink>
                    <span className="tabular-nums">
                        {filter.page + 1} / {pages}
                    </span>
                    <PageLink
                        to={
                            filter.page + 1 < pages &&
                            address({ ...filter, page: filter.page + 1 })
                        }
                        label={t('list.next')}
                    >
                        <ChevronRight />
                    </PageLink>
                </nav>
            )}
        </main>
    );
}

function PageLink({
    to,
    label,
    children,
}: {
    /** False at the first or last page. */
    to: string | false;
    label: string;
    children: React.ReactNode;
}) {
    return to ? (
        <Button variant="outline" size="icon" asChild>
            <Link href={to} aria-label={label}>
                {children}
            </Link>
        </Button>
    ) : (
        <Button variant="outline" size="icon" disabled aria-label={label}>
            {children}
        </Button>
    );
}
