import { useMutation, useQueryClient } from '@tanstack/react-query';
import { sendToStorage } from '@/lib/api/storage';
import { planKey } from '@/lib/billing/use-my-plan';
import {
    createSourceUpload,
    deleteAiImport,
    getAiImport,
    getAiImports,
    retryAiImport,
    startAiImport,
    type AiImport,
    type AiImportOverview,
    type StartAiImport,
} from '../api/ai-imports';
import type { SourceFile } from '../utils/source-files';
import { useAiWork, useStaleWork } from './use-ai-work';

const key = 'ai-import';

/** The import that runs or failed last. */
export const useAiImport = () =>
    useAiWork<AiImportOverview>({
        key,
        list: getAiImports,
        read: getAiImport,
        running: 'EXTRACTING',
    });

export function useAiImportActions() {
    const queries = useQueryClient();
    const show = (latest: AiImport | null) =>
        queries.setQueryData<AiImportOverview>(
            [key, 'overview'],
            (known) => known && { ...known, latest },
        );
    const settled = {
        networkMode: 'always' as const,
        onError: useStaleWork(key, 'IMPORT_NOT_FAILED'),
        onSettled: () => void queries.invalidateQueries({ queryKey: planKey }),
    };
    const start = useMutation({
        ...settled,
        mutationFn: async ({
            files,
            signal,
            onProgress,
            ...body
        }: Omit<StartAiImport, 'files'> & {
            files: SourceFile[];
            signal: AbortSignal;
            /** Percent of all files together. */
            onProgress: (percent: number) => void;
        }) => {
            const total = files.reduce((sum, { file }) => sum + file.size, 0);
            const sent: NonNullable<StartAiImport['files']> = [];
            let before = 0;
            for (const { file, type, role, fromPage, toPage } of files) {
                signal.throwIfAborted();
                const form = await createSourceUpload(type);
                await sendToStorage(form, file, {
                    signal,
                    onProgress: (percent) =>
                        onProgress(
                            ((before + (file.size * percent) / 100) / total) *
                                100,
                        ),
                });
                before += file.size;
                sent.push({
                    uploadKey: form.key,
                    role,
                    name: file.name
                        .slice(-200)
                        .replace(/[\p{Cc}\p{Cs}]/gu, ' '),
                    fromPage: fromPage ?? undefined,
                    toPage: toPage ?? undefined,
                });
            }
            signal.throwIfAborted();
            return startAiImport({ ...body, files: sent });
        },
        onSuccess: show,
    });
    const retry = useMutation({
        ...settled,
        mutationFn: retryAiImport,
        onSuccess: show,
    });
    const forget = useMutation({
        ...settled,
        mutationFn: deleteAiImport,
        onSuccess: () => show(null),
    });
    return { start, retry, forget, dismiss: () => show(null) };
}
