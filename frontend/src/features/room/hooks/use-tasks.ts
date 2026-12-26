import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as api from '../api/study';
import { roomKeys, studyKeys } from './keys';
import { useToast } from './use-toast';

export const useTasks = (day: string) =>
    useQuery({
        queryKey: studyKeys.day(day),
        queryFn: () => api.getTasks(day),
    });

export const useSharedTasks = (roomId: string) =>
    useQuery({
        queryKey: roomKeys.tasks(roomId),
        queryFn: () => api.getSharedTasks(roomId),
    });

/** Shows a change at once and takes it back when Spring refuses. */
export function useTaskActions(day: string) {
    const queries = useQueryClient();
    const toast = useToast();
    const queryKey = studyKeys.day(day);
    const write = (change: (tasks: api.Task[]) => api.Task[]) =>
        queries.setQueryData<api.Task[]>(queryKey, (tasks) =>
            tasks ? change(tasks) : tasks,
        );
    const settle = () =>
        queries.invalidateQueries({ queryKey: studyKeys.tasks });
    const before = async (change: (tasks: api.Task[]) => api.Task[]) => {
        await queries.cancelQueries({ queryKey });
        const old = queries.getQueryData<api.Task[]>(queryKey);
        write(change);
        return { old };
    };
    const undo = (error: unknown, old?: api.Task[]) => {
        queries.setQueryData(queryKey, old);
        toast.error(error);
    };
    return {
        add: useMutation({
            mutationFn: api.addTask,
            onSuccess: (task) =>
                write((tasks) => (task.day === day ? [...tasks, task] : tasks)),
            onError: toast.error,
        }),
        save: useMutation({
            mutationFn: api.saveTask,
            onMutate: (task) =>
                before((tasks) =>
                    tasks
                        .map((old) => (old.id === task.id ? task : old))
                        .filter((one) => one.day === day),
                ),
            onError: (error, _, context) => undo(error, context?.old),
            onSettled: settle,
        }),
        remove: useMutation({
            mutationFn: api.deleteTask,
            onMutate: (id) =>
                before((tasks) => tasks.filter((one) => one.id !== id)),
            onError: (error, _, context) => undo(error, context?.old),
            onSettled: settle,
        }),
    };
}
