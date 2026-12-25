import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { sendToStorage } from '@/lib/api/storage';
import { createUpload, type MediaKind } from '../api/tests';

const megabyte = 2 ** 20;
const maxSize: Record<MediaKind, number> = {
    AUDIO: 50 * megabyte,
    IMAGE: 5 * megabyte,
};
const byExtension: Record<string, string> = {
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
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

/** Sends one file straight to storage. Leaving the page or `cancel` stops it. */
export function useUpload(kind: MediaKind) {
    const [progress, setProgress] = useState<number | null>(null);
    const [refusal, refuse] = useState<'type' | 'size' | null>(null);
    const abort = useRef<AbortController>(undefined);
    const send = useMutation({
        mutationFn: async ({ file, type }: { file: File; type: string }) => {
            const { signal } = abort.current!;
            const form = await createUpload(kind, type);
            await sendToStorage(form, file, {
                signal,
                onProgress: setProgress,
            });
            return form.key;
        },
    });

    /** The key to save the file with, or null when it was not sent. */
    async function upload(file: File) {
        const type = mediaType(file);
        send.reset();
        refuse(null);
        if (!type?.startsWith(kind.toLowerCase()) || !file.size) {
            refuse('type');
            return null;
        }
        // Checked here as well, because asking for an upload uses up one of 30 a day.
        if (file.size > maxSize[kind]) {
            refuse('size');
            return null;
        }
        const own = (abort.current = new AbortController());
        setProgress(0);
        try {
            const key = await send.mutateAsync({ file, type });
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
