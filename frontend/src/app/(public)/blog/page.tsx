import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { site } from '@/config/site';
import { getPosts, getTags } from '@/features/blog/api/server';
import { PostList } from '@/features/blog/components/post-list';
import { hasSessionCookie } from '@/lib/auth/session';

type Search = Promise<Record<string, string | string[] | undefined>>;

/** What the address asks for, without what cannot be right. */
async function filterOf(search: Search) {
    const { tag, q, page } = await search;
    return {
        tag: typeof tag === 'string' ? tag.slice(0, 100) : '',
        q: typeof q === 'string' ? q.trim().slice(0, 100) : '',
        page: Math.min(10_000, Math.max(0, Math.floor(Number(page) || 1) - 1)),
    };
}

export async function generateMetadata({
    searchParams,
}: {
    searchParams: Search;
}): Promise<Metadata> {
    const t = await getTranslations('blog');
    const { tag, q, page } = await filterOf(searchParams);
    const name = tag && (await getTags()).find((one) => one.slug === tag)?.name;
    const title = name ? t('list.tagTitle', { tag: name }) : t('title');
    const query = new URLSearchParams({
        ...(tag && { tag }),
        ...(page && { page: String(page + 1) }),
    });
    return {
        metadataBase: new URL(site.url),
        title,
        description: t('list.description'),
        alternates: { canonical: query.size ? `/blog?${query}` : '/blog' },
        // Every search would be one more page with the same articles.
        ...(q && { robots: { index: false, follow: true } }),
        openGraph: {
            type: 'website',
            siteName: site.name,
            url: '/blog',
            title,
            description: t('list.description'),
            images: [{ url: '/landing/share.jpg', width: 1200, height: 630 }],
        },
        twitter: { card: 'summary_large_image' },
    };
}

export default async function Page({ searchParams }: { searchParams: Search }) {
    const { tag, q, page } = await filterOf(searchParams);
    const start = !tag && !q && !page;
    const [featured, found, tags, signedIn] = await Promise.all([
        start ? getPosts({ featured: true }) : null,
        getPosts({ tag, q, page, featured: tag || q ? undefined : false }),
        getTags(),
        hasSessionCookie(),
    ]);
    return (
        <PostList
            featured={featured?.posts ?? []}
            posts={found.posts}
            total={found.total}
            tags={tags}
            filter={{ tag, q, page }}
            signedIn={signedIn}
        />
    );
}
