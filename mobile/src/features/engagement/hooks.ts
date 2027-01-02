import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getAchievements, getHabit, saveHabit } from './api';

const habitKey = ['engagement', 'habit'];

export const useHabit = () =>
    useQuery({ queryKey: habitKey, queryFn: getHabit });
export const useAchievements = () =>
    useQuery({
        queryKey: ['engagement', 'achievements'],
        queryFn: getAchievements,
    });

export function useSaveHabit() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: saveHabit,
        onSuccess: async (habit) => {
            await queries.cancelQueries({ queryKey: habitKey });
            queries.setQueryData(habitKey, habit);
        },
    });
}
