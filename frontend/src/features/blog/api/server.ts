// Calls made by the Next.js server itself, over the internal network. They carry no cookie, so what
// comes back, and the page made of it, is the same for everyone.
import { cache } from 'react';
import type { components } from '@/lib/api/schema';

type Schemas = components['schemas'];
export type PostSummary = Schemas['PostSummaryResponse'];
export type Post = Schemas['PostResponse'];
export type Tag = Schemas['TagResponse'];

type Answer<Data> = { data: Data; meta?: { total: number } };

/** Null when it does not exist. Throws when Spring cannot answer, which shows the error page. */
async function read<Data>(path: string): Promise<Answer<Data> | null> {
    const origin = process.env.SPRING_INTERNAL_URL ?? 'http://backend:8080';
    const response = await fetch(`${origin}/api/v1/blog${path}`, {
        // An article that was taken down must be gone with the next request.
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(5000),
    });
    // 400: the address holds what Spring does not even look up.
    if ([400, 404].includes(response.status)) return null;
    if (!response.ok) throw new Error(`Spring answered ${response.status}`);
    return response.json();
}

export const pageSize = 12;

export async function getPosts(filter: {
    tag?: string;
    q?: string;
    featured?: boolean;
    page?: number;
}) {
    const query = new URLSearchParams({ size: String(pageSize) });
    for (const [name, value] of Object.entries(filter))
        if (value !== undefined && value !== '') query.set(name, String(value));
    const answer = await read<PostSummary[]>(`/posts?${query}`);
    return { posts: answer?.data ?? [], total: answer?.meta?.total ?? 0 };
}

/** Remembered for one request: the page and its metadata both ask. */
export const getPost = cache(async (slug: string) => {
    const answer = await read<Post>(`/posts/${encodeURIComponent(slug)}`);
    return answer?.data ?? null;
});

export const getTags = async () => (await read<Tag[]>('/tags'))?.data ?? [];

export const getAddresses = async () =>
    (await read<Schemas['PostAddressResponse'][]>('/sitemap'))?.data ?? [];
