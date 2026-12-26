import type { MetadataRoute } from 'next';
import { site } from '@/config/site';

export default function robots(): MetadataRoute.Robots {
    return {
        // Pictures of articles are below /api, and share cards need them.
        rules: {
            userAgent: '*',
            allow: ['/', '/api/v1/blog/images/'],
            disallow: '/api/',
        },
        sitemap: `${site.url}/sitemap.xml`,
    };
}
