import {
    keepPreviousData,
    useMutation,
    useQuery,
    useQueryClient,
} from '@tanstack/react-query';
import { ApiError } from '@/lib/api/errors';
import {
    getLesson,
    listLessons,
    type Lesson,
    type LessonFilter,
} from '../api/lessons';

const lists = ['lessons', 'list'];
const lessonKey = (id: string) => ['lessons', 'one', id];

export const useLessons = (filter: LessonFilter) =>
    useQuery({
        queryKey: [...lists, filter],
        queryFn: () => listLessons(filter),
        placeholderData: keepPreviousData,
    });

/** Read again by itself only while the machine writes: every call gives another link to the file. */
export const useLesson = (id: string) =>
    useQuery({
        queryKey: lessonKey(id),
        queryFn: () => getLesson(id),
        staleTime: Infinity,
        gcTime: 0,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        refetchInterval: ({ state }) =>
            state.data?.transcriptStatus === 'DRAFTING' && 3000,
    });

/** A change to one lesson. The page goes on with what the server stored. */
export function useLessonAction<Input>(
    action: (input: Input) => Promise<Lesson>,
) {
    const queries = useQueryClient();
    return useMutation({
        mutationFn: action,
        onSuccess: (lesson) => {
            queries.setQueryData(lessonKey(lesson.id), lesson);
            void queries.invalidateQueries({ queryKey: lists });
        },
        onError: (error) => {
            // Somebody published it or asked for a draft meanwhile: show what it is now.
            if (error instanceof ApiError && error.status === 409)
                void queries.invalidateQueries({ queryKey: ['lessons'] });
        },
    });
}
