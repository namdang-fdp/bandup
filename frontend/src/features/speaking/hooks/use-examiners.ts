import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { sendToStorage } from '@/lib/api/storage';
import {
    createExaminer,
    deleteExaminer,
    listExaminers,
    prepareUpload,
    saveExaminer,
    shareExaminer,
} from '../api/speaking';

const KEY = ['speaking', 'examiners'];
/** Milliseconds. A picture that takes longer comes with the next visit. */
const PICTURE = 3 * 60_000;

export const useExaminers = () =>
    useQuery({
        queryKey: KEY,
        queryFn: listExaminers,
        // Blender needs seconds for a face, and some more for its picture.
        refetchInterval: ({ state }) =>
            state.data?.examiners.some(
                ({ status, portraitUrl, createdAt }) =>
                    status === 'CONVERTING' ||
                    (status === 'READY' &&
                        !portraitUrl &&
                        Date.now() - Date.parse(createdAt) < PICTURE),
            )
                ? 3_000
                : false,
    });

type New = { file: Blob; name: string; voice: string };

/** Sends the file straight to storage, then has it converted. */
export function useCreateExaminer(onProgress: (percent: number) => void) {
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: async ({ file, name, voice }: New) => {
            const form = await prepareUpload();
            await sendToStorage(form, file, { onProgress });
            return createExaminer({ name, voice, uploadKey: form.key });
        },
        onSettled: () => queries.invalidateQueries({ queryKey: KEY }),
    });
}

/** Changes one examiner, then reads the list again. */
function useChange<Input>(change: (input: Input) => Promise<unknown>) {
    const queries = useQueryClient();
    return useMutation({
        networkMode: 'always',
        mutationFn: change,
        onSettled: () => queries.invalidateQueries({ queryKey: KEY }),
    });
}
export const useSaveExaminer = () =>
    useChange(
        ({ id, ...request }: { id: string; name: string; voice: string }) =>
            saveExaminer(id, request),
    );
export const useShareExaminer = () =>
    useChange(({ id, shared }: { id: string; shared: boolean }) =>
        shareExaminer(id, shared),
    );
export const useDeleteExaminer = () => useChange(deleteExaminer);
