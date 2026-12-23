import { useQuery } from '@tanstack/react-query';
import { getSecurityOverview } from '../api/auth';

export const useSecurityOverview = (userId: string) =>
    useQuery({
        queryKey: ['security', userId],
        queryFn: getSecurityOverview,
    });
