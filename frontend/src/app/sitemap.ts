import type { MetadataRoute } from 'next';
import { site } from '@/config/site';
import { getAddresses } from '@/features/blog/api/server';

/** Asked for on every request: an article that was taken down must be gone from here too. */
export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const posts = await getAddresses();
    return [
        ...['/', '/blog', '/privacy', '/purchase-policy'].map((path) => ({
            url: new URL(path, site.url).href,
        })),
        ...posts.map(({ slug, updatedAt }) => ({
            url: `${site.url}/blog/${slug}`,
            lastModified: updatedAt,
        })),
    ];
}
