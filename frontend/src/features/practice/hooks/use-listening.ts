import { useMutation, useQuery } from '@tanstack/react-query';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ApiError } from '@/lib/api/errors';
import {
    getClip,
    openSentence,
    saveSentence,
    scoreSpeech,
    type Difficulty,
    type WrittenSentence,
} from '../api/listening';

/**
 * Asked for once per visit: every call gives new links, which would stop what is playing.
 * Not kept after it, because the sentences saved meanwhile are not in it.
 */
export const useClip = (clipId: string) =>
    useQuery({
        queryKey: ['practice', 'listening', clipId],
        queryFn: () => getClip(clipId),
        staleTime: Infinity,
        gcTime: 0,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

const write = {
    // Offline it fails at once, instead of waiting in silence for the connection.
    networkMode: 'always',
    // Every reply of Spring changes the XSRF token, so a request that leaves at that very
    // moment carries an old one and is denied. The next one is not.
    retry: (failures: number, error: Error) =>
        failures < 1 && error instanceof ApiError && error.status === 403,
    retryDelay: 0,
} as const;

/** Opening changes nothing, so it can be repeated and kept like something that is read. */
export const useSentence = (clipId: string, index: number) =>
    useQuery({
        ...write,
        queryKey: ['practice', 'listening', clipId, 'sentence', index],
        queryFn: () => openSentence(clipId, index),
        staleTime: Infinity,
        gcTime: 0,
        refetchOnReconnect: false,
    });

export const useSaveSentence = (clipId: string) =>
    useMutation({
        ...write,
        mutationFn: ({
            index,
            sentence,
        }: {
            index: number;
            sentence: WrittenSentence;
        }) => saveSentence(clipId, index, sentence),
    });

export const useScoreSpeech = (clipId: string) =>
    useMutation({
        ...write,
        mutationFn: ({ index, wav }: { index: number; wav: Blob }) =>
            scoreSpeech(clipId, index, wav),
    });

/** The last choice, on this computer. Read only by screens that wait for data first. */
export const useDifficulty = create<{
    difficulty: Difficulty;
    setDifficulty: (difficulty: Difficulty) => void;
}>()(
    persist(
        (set) => ({
            difficulty: 'MEDIUM',
            setDifficulty: (difficulty) => set({ difficulty }),
        }),
        { name: 'bandup.dictation-difficulty' },
    ),
);
