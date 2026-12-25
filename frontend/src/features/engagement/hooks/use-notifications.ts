import {
    useInfiniteQuery,
    useMutation,
    useQueryClient,
} from '@tanstack/react-query';
import { notificationsKey } from '@/lib/notifications/use-unread';
import { listNotifications, markRead } from '../api/notifications';

export const useNotifications = () =>
    useInfiniteQuery({
        queryKey: [notificationsKey, 'list'],
        queryFn: ({ pageParam }) => listNotifications(pageParam),
        initialPageParam: 0,
        getNextPageParam: ({ meta }) =>
            (meta.page + 1) * meta.size < meta.total
                ? meta.page + 1
                : undefined,
        // A new one moves the others down a place, so the next page may repeat one.
        select: ({ pages }) => [
            ...new Map(
                pages.flatMap(({ data }) => data).map((one) => [one.id, one]),
            ).values(),
        ],
    });

export function useMarkRead() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: (id?: string) => markRead(id),
        onSettled: () =>
            queries.invalidateQueries({ queryKey: [notificationsKey] }),
    });
}
