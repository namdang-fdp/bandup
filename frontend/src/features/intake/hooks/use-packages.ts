import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getPackage, listPackages } from '../api/packages';

export const packagesKey = 'packages';

/** The server works in the background, so a page looks again until it is done. */
export const lookAgain = 2500;

export const usePackages = (page: number, size: number) =>
    useQuery({
        queryKey: [packagesKey, 'my', page, size],
        queryFn: () => listPackages({ page, size }),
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
