import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { listFlags } from '../api/flags';
import { testsKey } from './use-tests';

export const useFlags = (page: number, size: number) =>
    useQuery({
        queryKey: [testsKey, 'flags', page, size],
        queryFn: () => listFlags({ page, size }),
        placeholderData: keepPreviousData,
    });
