import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { ApiError } from '@/lib/api/errors';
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
import { testsKey } from './use-tests';

const overviewKey = ['ai-import', 'overview'];
const importKey = (id?: string) => ['ai-import', 'one', id];

/** The import that runs or failed last, also after a reload. One that is done stays until then. */
export function useAiImport() {
    const queries = useQueryClient();
    const overview = useQuery({
        queryKey: overviewKey,
        queryFn: getAiImports,
        // The server forgets an import that is done, but this page has yet to say so.
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });
    const latest = overview.data?.latest;
    const running = latest?.status === 'EXTRACTING';
    const watched = useQuery({
        queryKey: importKey(latest?.id),
        queryFn: () => getAiImport(latest!.id),
        enabled: running,
        refetchInterval: ({ state }) =>
            (state.data?.status ?? 'EXTRACTING') === 'EXTRACTING' && 3000,
    });
    const current = (running && watched.data) || latest || null;
    const ended = running && current?.status !== 'EXTRACTING';
    useEffect(() => {
        if (!ended) return;
        // There is a new draft, or a use of the plan has come back.
        void queries.invalidateQueries({ queryKey: [testsKey] });
        void queries.invalidateQueries({ queryKey: planKey });
    }, [ended, queries]);
    return { overview, current, offline: running && watched.isError };
}

export function useAiImportActions() {
    const queries = useQueryClient();
    const show = (latest: AiImport | null) =>
        queries.setQueryData<AiImportOverview>(
            overviewKey,
            (known) => known && { ...known, latest },
        );
    const settled = {
        networkMode: 'always' as const,
        onError: (error: unknown) => {
            // Started or ended in another tab meanwhile.
            if (
                error instanceof ApiError &&
                (error.status === 404 ||
                    ['AI_WORK_RUNNING', 'IMPORT_NOT_FAILED'].includes(
                        error.code,
                    ))
            )
                void queries.invalidateQueries({ queryKey: overviewKey });
        },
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
