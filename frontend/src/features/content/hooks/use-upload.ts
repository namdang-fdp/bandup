import { useMutation } from '@tanstack/react-query';
import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api/errors';
import type { Upload } from '../api/tests';

const megabyte = 2 ** 20;
const kinds = {
    AUDIO: { type: 'audio/', maxSize: 50 * megabyte },
    VIDEO: { type: 'video/', maxSize: 100 * megabyte },
    IMAGE: { type: 'image/', maxSize: 5 * megabyte },
    POSTER: { type: 'image/', maxSize: 5 * megabyte },
};
export type FileKind = keyof typeof kinds;
const byExtension: Record<string, string> = {
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    mp4: 'video/mp4',
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
};

/** The type to ask an upload for. Browsers disagree on the name of M4A and MP3, or give none. */
export function mediaType(file: File): string | null {
    const extension = file.name.split('.').pop()!.toLowerCase();
    return byExtension[extension] ?? null;
}

/**
 * Sends one file straight to storage, with the form that `ask` gets for it. Leaving the page or
 * `cancel` stops it.
 */
export function useUpload<Kind extends FileKind>(
    allowed: Kind[],
    ask: (kind: Kind, contentType: string) => Promise<Upload>,
) {
    const [progress, setProgress] = useState<number | null>(null);
    const [refusal, refuse] = useState<'type' | 'size' | null>(null);
    const abort = useRef<AbortController>(undefined);
    const send = useMutation({
        mutationFn: async ({
            file,
            type,
            kind,
        }: {
            file: File;
            type: string;
            kind: Kind;
        }) => {
            const { signal } = abort.current!;
            const { key, url, fields } = await ask(kind, type);
            const body = new FormData();
            for (const [name, value] of Object.entries(fields))
                body.append(name, value);
            // Storage ignores every field after the file.
            body.append('file', file);
            // Not apiClient: storage is another site and must not get our headers.
            await axios
                .post(url, body, {
                    signal,
                    onUploadProgress: ({ loaded, total }) =>
                        setProgress(total ? (loaded / total) * 100 : 0),
                })
                .catch((error) => {
                    if (signal.aborted) throw error;
                    throw axios.isAxiosError(error) && error.response
                        ? new ApiError(
                              error.response.status,
                              'STORAGE_UNAVAILABLE',
                          )
                        : new ApiError(null, 'NETWORK_ERROR');
                });
            return key;
        },
    });

    /** The key to save the file with, or null when it was not sent. */
    async function upload(file: File) {
        const type = mediaType(file);
        const kind = allowed.find((one) => type?.startsWith(kinds[one].type));
        send.reset();
        refuse(null);
        if (!type || !kind || !file.size) {
            refuse('type');
            return null;
        }
        // Checked here as well, because asking for an upload uses up one of 30 a day.
        if (file.size > kinds[kind].maxSize) {
            refuse('size');
            return null;
        }
        const own = (abort.current = new AbortController());
        setProgress(0);
        try {
            const key = await send.mutateAsync({ file, type, kind });
            return own.signal.aborted ? null : key;
        } catch {
            if (own.signal.aborted) send.reset();
            return null;
        } finally {
            setProgress(null);
        }
    }

    const cancel = () => abort.current?.abort();
    const busy = progress !== null;
    useEffect(() => () => abort.current?.abort(), []);
    useEffect(() => {
        if (!busy) return;
        const hold = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', hold);
        return () => window.removeEventListener('beforeunload', hold);
    }, [busy]);

    return { upload, progress, cancel, error: refusal ?? send.error };
}
