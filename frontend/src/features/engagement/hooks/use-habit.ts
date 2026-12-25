import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getHabit, saveHabit, turnRemindersOff } from '../api/habit';

const habitKey = ['engagement', 'habit'];

/** Read again on every visit: each answer elsewhere changes it. */
export const useHabit = () =>
    useQuery({ queryKey: habitKey, queryFn: getHabit, staleTime: 0 });

export function useSaveHabit() {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: saveHabit,
        onSuccess: async (habit) => {
            // A read that started before this write would bring the old values back.
            await queries.cancelQueries({ queryKey: habitKey });
            queries.setQueryData(habitKey, habit);
        },
    });
}

export const useTurnRemindersOff = () =>
    useMutation({ mutationFn: turnRemindersOff, networkMode: 'always' });
