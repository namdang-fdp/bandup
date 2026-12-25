import { useQuery } from '@tanstack/react-query';
import { getAchievements } from '../api/achievements';

/** Read again on every visit: each answer elsewhere changes it. */
export const useAchievements = () =>
    useQuery({
        queryKey: ['engagement', 'achievements'],
        queryFn: getAchievements,
        staleTime: 0,
    });
