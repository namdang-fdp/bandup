import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../../../frontend/src/lib/api/errors';
import {
    getClip,
    listClips,
    openSentence,
    pageSize,
    saveSentence,
    scoreSpeech,
    type ClipFilter,
    type SpokenSentence,
    type WrittenSentence,
} from './api';
import { useRecorder, type Recording } from './use-recorder';

const key = ['listening'] as const;

export const useClips = (filter: ClipFilter) =>
    useInfiniteQuery({
        queryKey: [...key, 'list', filter],
        queryFn: ({ pageParam }) => listClips(filter, pageParam),
        initialPageParam: 0,
        getNextPageParam: ({ meta }, pages) =>
            pages.length * pageSize < meta.total ? pages.length : undefined,
    });

/**
 * Asked for once per visit: every call gives new links, which would stop what is playing. Not kept
 * after it, because the sentences saved meanwhile are not in it.
 */
export const useClip = (clipId: string) =>
    useQuery({
        queryKey: [...key, 'clip', clipId],
        queryFn: () => getClip(clipId),
        staleTime: Infinity,
        gcTime: 0,
        refetchOnReconnect: false,
    });

/** Opening changes nothing, so it can be repeated and kept like something that is read. */
export const useSentence = (clipId: string, index: number) =>
    useQuery({
        queryKey: [...key, 'clip', clipId, 'sentence', index],
        queryFn: () => openSentence(clipId, index),
        staleTime: Infinity,
        gcTime: 0,
        refetchOnReconnect: false,
    });

export const useSaveSentence = (clipId: string) =>
    useMutation({
        mutationFn: ({
            index,
            sentence,
        }: {
            index: number;
            sentence: WrittenSentence;
        }) => saveSentence(clipId, index, sentence),
        // The list says how much of each clip is done.
        onSuccess: (_, __, ___, { client }) =>
            client.invalidateQueries({ queryKey: [...key, 'list'] }),
    });

/** The last recording of a sentence in this visit, and what became of it. */
export type Take = Recording & {
    /** The sentence as it was said. */
    text: string;
    /** The file to play it from. */
    url: string;
    scoring?: boolean;
    result?: SpokenSentence;
    error?: unknown;
};

/** What the learner said is on the phone only as long as the clip is open. */
function useFiles() {
    const files = useRef<File[]>([]);
    useEffect(() => {
        const mine = files.current;
        return () =>
            mine.forEach((file) => {
                if (file.exists) file.delete();
            });
    }, []);
    return (wav: Uint8Array) => {
        const file = new File(Paths.cache, `take-${Date.now()}.wav`);
        file.write(wav);
        files.current.push(file);
        return file.uri;
    };
}

/**
 * Records sentences and has them scored. While scoring is off or used up, recordings stay on the
 * phone.
 */
export function useTakes(clipId: string, speechScoring: boolean) {
    const recorder = useRecorder();
    const keep = useFiles();
    const { mutateAsync } = useMutation({
        mutationFn: ({ index, wav }: { index: number; wav: Uint8Array }) =>
            scoreSpeech(clipId, index, wav),
        onSuccess: (_, __, ___, { client }) =>
            client.invalidateQueries({ queryKey: [...key, 'list'] }),
    });
    const [takes, setTakes] = useState<Record<number, Take | undefined>>({});
    const [refused, setRefused] = useState(false);
    const [limitedUntil, setLimitedUntil] = useState<number>();
    const off = refused || !speechScoring;

    useEffect(() => {
        if (!limitedUntil) return;
        const timer = setTimeout(
            () => setLimitedUntil(undefined),
            limitedUntil - Date.now(),
        );
        return () => clearTimeout(timer);
    }, [limitedUntil]);

    async function score(index: number, take: Take) {
        const change = (changes: Partial<Take>) =>
            setTakes((all) =>
                // It may have been said again meanwhile.
                all[index]?.wav === take.wav
                    ? { ...all, [index]: { ...all[index], ...changes } }
                    : all,
            );
        change({ scoring: true, error: undefined });
        try {
            const result = await mutateAsync({ index, wav: take.wav });
            change({ scoring: false, result });
        } catch (error) {
            const { code, retryAfter } = error as ApiError;
            if (code === 'SPEECH_OFF') setRefused(true);
            else if (code === 'RATE_LIMITED')
                setLimitedUntil(Date.now() + (retryAfter ?? 60) * 1000);
            else return change({ scoring: false, error });
            change({ scoring: false });
        }
    }

    return {
        takes,
        off,
        limitedUntil,
        recorder,
        score,
        record(index: number, text: string) {
            void recorder.start((recording) => {
                const take = { ...recording, text, url: keep(recording.wav) };
                setTakes((all) => ({ ...all, [index]: take }));
                if (recording.voice && !off && !limitedUntil)
                    void score(index, take);
            });
        },
    };
}
export type Takes = ReturnType<typeof useTakes>;
