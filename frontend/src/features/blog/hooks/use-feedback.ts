import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { useOpenAccount } from '@/lib/auth/use-account';
import {
    getPostForMe,
    getPostsOf,
    getSavedPosts,
    react,
    setSaved,
    type PostForMe,
    type Reaction,
} from '../api/feedback';

const savedKey = 'saved-posts';

/** What an article is to the reader. Asks nothing for a visitor. */
export function usePostForMe(postId: string) {
    const account = useOpenAccount();
    return useQuery({
        queryKey: ['post-for-me', postId],
        queryFn: () => getPostForMe(postId),
        enabled: !!account,
    });
}

/** Shows the choice at once and takes it back when saving it failed. */
export function useChangeForMe(postId: string) {
    const queries = useQueryClient();
    const key = ['post-for-me', postId];
    return useMutation({
        // One after the other, so the last click wins.
        scope: { id: `post-for-me-${postId}` },
        mutationFn: async (
            change: { reaction: Reaction | null } | { saved: boolean },
        ) => {
            if ('saved' in change) await setSaved(postId, change.saved);
            else await react(postId, change.reaction);
        },
        onMutate: async (change) => {
            await queries.cancelQueries({ queryKey: key });
            const before = queries.getQueryData<PostForMe>(key);
            queries.setQueryData<PostForMe>(
                key,
                (now) => now && { ...now, ...change },
            );
            return before;
        },
        onError: (_error, _change, before) => queries.setQueryData(key, before),
        onSettled: () => queries.invalidateQueries({ queryKey: [savedKey] }),
    });
}

export const useSavedPosts = (page: number, size: number) =>
    useQuery({
        queryKey: [savedKey, page, size],
        queryFn: () => getSavedPosts(page, size),
        placeholderData: keepPreviousData,
    });

export const usePostsOf = (authorId: string, size: number) =>
    useQuery({
        queryKey: ['posts-of', authorId, size],
        queryFn: () => getPostsOf(authorId, size),
    });
