import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import {
    getPost,
    getReports,
    getStats,
    getTags,
    listPosts,
    type PostStatus,
    type Scope,
} from '../api/posts';
import { lastSave } from './use-post-autosave';

/** Every query about articles starts with it, so one change refreshes them all. */
export const postsKey = 'posts';

export const usePosts = (
    scope: Scope,
    filter: { status?: PostStatus; title?: string; page: number; size: number },
) =>
    useQuery({
        queryKey: [postsKey, scope, 'list', filter],
        queryFn: () => listPosts(scope, filter),
        placeholderData: keepPreviousData,
    });

export const usePost = (scope: Scope, id: string) =>
    useQuery({
        queryKey: [postsKey, scope, 'one', id],
        // The editor that was just left may still be saving.
        queryFn: () => lastSave().then(() => getPost(scope, id)),
        // An editor must start from what the server has now, never from an older copy.
        gcTime: 0,
        refetchOnWindowFocus: false,
    });

export const useStats = (id: string) =>
    useQuery({
        queryKey: [postsKey, 'stats', id],
        queryFn: () => getStats(id),
    });

export const useTags = () =>
    useQuery({ queryKey: [postsKey, 'tags'], queryFn: getTags });

export const useReports = (page: number, size: number) =>
    useQuery({
        queryKey: [postsKey, 'reports', page, size],
        queryFn: () => getReports(page, size),
        placeholderData: keepPreviousData,
    });

/** A change to an article, a tag or a report. What is on screen is read again afterwards. */
export function usePostAction<Input, Output>(
    action: (input: Input) => Promise<Output>,
) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: action,
        onSuccess: () =>
            void queries.invalidateQueries({ queryKey: [postsKey] }),
    });
}
