import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listClips, type ClipFilter } from '../api/library';

export const useLibrary = (filter: ClipFilter) =>
    useQuery({
        queryKey: ['practice', 'library', filter],
        queryFn: () => listClips(filter),
        placeholderData: keepPreviousData,
    });
