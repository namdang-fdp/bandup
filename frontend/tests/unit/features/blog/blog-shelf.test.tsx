import { beforeEach, expect, it, vi } from 'vitest';
import * as api from '@/features/blog/api/server';
import { BlogShelf, Shelf } from '@/features/blog/components/blog-shelf';

vi.mock('@/features/blog/api/server');

const posts = (...ids: string[]) => ({
    posts: ids.map((id) => ({ id }) as api.PostSummary),
    total: ids.length,
});
const shown = async () => {
    const shelf = await BlogShelf();
    return (
        shelf &&
        (shelf.props as React.ComponentProps<typeof Shelf>).posts.map(
            ({ id }) => id,
        )
    );
};

beforeEach(() => vi.resetAllMocks());

it('puts what a reviewer picked first and repeats nothing', async () => {
    vi.mocked(api.getPosts).mockImplementation(async ({ featured }) =>
        featured ? posts('c') : posts('a', 'b', 'c', 'd'),
    );
    expect(await shown()).toEqual(['c', 'a', 'b']);
});

it('leaves the home page alone without articles or without Spring', async () => {
    vi.mocked(api.getPosts).mockResolvedValue(posts());
    expect(await shown()).toBe(false);
    vi.mocked(api.getPosts).mockRejectedValue(new Error('Spring answered 503'));
    expect(await shown()).toBe(false);
});
