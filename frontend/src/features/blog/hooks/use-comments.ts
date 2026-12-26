import {
    useInfiniteQuery,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query';
import {
    commentsPerPage,
    getAnswers,
    getThread,
    type Order,
    type Target,
} from '../api/comments';

const commentsKey = 'comments';

export const useThread = (target: Target, order: Order, enabled: boolean) =>
    useInfiniteQuery({
        queryKey: [commentsKey, target.kind, target.id, order],
        queryFn: ({ pageParam }) => getThread(target, order, pageParam),
        initialPageParam: 0,
        getNextPageParam: (last, pages) =>
            pages.length * commentsPerPage < last.total
                ? pages.length
                : undefined,
        enabled,
    });

/** All answers to a comment. Asked for when the reader wants more than the first three. */
export const useAnswers = (commentId: string, enabled: boolean) =>
    useInfiniteQuery({
        queryKey: [commentsKey, 'answers', commentId],
        queryFn: ({ pageParam }) => getAnswers(commentId, pageParam),
        initialPageParam: 0,
        getNextPageParam: (last, pages) =>
            pages.length * commentsPerPage < last.meta.total
                ? pages.length
                : undefined,
        enabled,
    });

/** A change to a comment. Busy until the list shows it. */
export function useCommentAction<Input, Output>(
    action: (input: Input) => Promise<Output>,
) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: action,
        onSuccess: () => queries.invalidateQueries({ queryKey: [commentsKey] }),
    });
}
