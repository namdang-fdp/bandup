import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import {
    getPackage,
    getReviewPackage,
    listPackages,
    listReviewPackages,
    viewItem,
} from '../api/packages';

export const packagesKey = 'packages';

/** The server works in the background, so a page looks again until it is done. */
export const lookAgain = 2500;

export const usePackages = (page: number, size: number, type?: string) =>
    useQuery({
        queryKey: [packagesKey, 'my', page, size, type],
        queryFn: () => listPackages({ page, size, type }),
        placeholderData: keepPreviousData,
        refetchInterval: ({ state }) =>
            state.data?.data.some(({ pending }) => pending) ? lookAgain : false,
    });

export const usePackage = (id: string) =>
    useQuery({
        queryKey: [packagesKey, 'my', id],
        queryFn: () => getPackage(id),
        refetchInterval: ({ state }) =>
            state.data?.processing ? lookAgain : false,
    });

export const useReviewPackages = (page: number, size: number) =>
    useQuery({
        queryKey: [packagesKey, 'review', page, size],
        queryFn: () => listReviewPackages({ page, size }),
        placeholderData: keepPreviousData,
        refetchInterval: ({ state }) =>
            state.data?.data.some(({ pending }) => pending) ? lookAgain : false,
    });

export const useReviewPackage = (id: string) =>
    useQuery({
        queryKey: [packagesKey, 'review', id],
        queryFn: () => getReviewPackage(id),
        refetchInterval: ({ state }) =>
            state.data?.processing || state.data?.action?.status === 'RUNNING'
                ? lookAgain
                : false,
    });

/** Tells the server which version of an item this reviewer opened. */
export function useViewItem(id: string, itemId: string) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: (revision: string) => viewItem(id, itemId, revision),
        onSettled: () =>
            void queries.invalidateQueries({ queryKey: [packagesKey] }),
    });
}
