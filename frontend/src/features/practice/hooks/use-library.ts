import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listClips, type ClipFilter } from '../api/library';

export const libraryQuery = (filter: ClipFilter) => ({
    queryKey: ['practice', 'library', filter],
    queryFn: () => listClips(filter),
    placeholderData: keepPreviousData,
});

export const useLibrary = (filter: ClipFilter) =>
    useQuery(libraryQuery(filter));
