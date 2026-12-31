import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { site } from '@/config/site';
import { getPost } from '@/features/blog/api/server';
import { JsonLd } from '@/features/blog/components/json-ld';
import { PostPage } from '@/features/blog/components/post-page';
import { examTexts } from '@/i18n/text-groups';
import { Texts } from '@/i18n/texts';

type Params = Promise<{ slug: string }>;

/** The article, or the way to it from an address it had before. */
async function open(params: Params) {
    const { slug } = await params;
    const post = await getPost(decodeURIComponent(slug));
    if (!post) notFound();
    if (post.summary.slug !== slug)
        permanentRedirect(`/blog/${post.summary.slug}`);
    return post;
}

export async function generateMetadata({
    params,
}: {
    params: Params;
}): Promise<Metadata> {
    const { summary } = await open(params);
    const { title, excerpt, cover } = summary;
    return {
        metadataBase: new URL(site.url),
        title,
        description: excerpt,
        authors: [{ name: summary.authorName }],
        alternates: { canonical: `/blog/${summary.slug}` },
        openGraph: {
            type: 'article',
            siteName: site.name,
            url: `/blog/${summary.slug}`,
            locale: (await getLocale()) === 'en' ? 'en_US' : 'vi_VN',
            title,
            description: excerpt,
            publishedTime: summary.publishedAt,
            modifiedTime: summary.updatedAt,
            authors: [summary.authorName],
            tags: summary.tags.map(({ name }) => name),
            images: [
                cover
                    ? {
                          url: cover.url,
                          width: cover.width,
                          height: cover.height,
                      }
                    : { url: '/landing/share.jpg', width: 1200, height: 630 },
            ],
        },
        twitter: { card: 'summary_large_image' },
    };
}

export default async function Page({ params }: { params: Params }) {
    const post = await open(params);
    const { summary } = post;
    const url = `${site.url}/blog/${summary.slug}`;
    return (
        <Texts
            names={[
                ...examTexts,
                'blog.edit',
                'blog.manage',
                'blog.contents',
                'blog.reactions',
                'blog.save',
                'blog.share',
                'blog.more',
                'blog.reaction',
                'blog.report',
                'blog.comments',
                'blog.toast',
                'blog.toComments',
            ]}
        >
            <>
                <JsonLd
                    data={{
                        '@type': 'BlogPosting',
                        headline: summary.title,
                        description: summary.excerpt,
                        image: new URL(
                            summary.cover?.url ?? '/landing/share.jpg',
                            site.url,
                        ).href,
                        datePublished: summary.publishedAt,
                        dateModified: summary.updatedAt,
                        author: { '@type': 'Person', name: summary.authorName },
                        publisher: {
                            '@type': 'Organization',
                            name: site.name,
                            url: site.url,
                        },
                        keywords: summary.tags
                            .map(({ name }) => name)
                            .join(', '),
                        commentCount: summary.commentCount,
                        mainEntityOfPage: url,
                        url,
                    }}
                />
                <PostPage post={post} />
            </>
        </Texts>
    );
}
