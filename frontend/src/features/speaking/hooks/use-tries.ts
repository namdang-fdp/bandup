import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { ApiError } from '@/lib/api/errors';
import { sendToStorage } from '@/lib/api/storage';
import {
    getBetterVoice,
    listTries,
    prepareTry,
    sendTry,
    type Tries,
} from '../api/speaking';
import { keepLink, triesKey } from './use-sessions';

/** What was said again. Asks again while something is being listened to. */
export function useTries(id: string, enabled = true) {
    const queries = useQueryClient();
    return useQuery({
        queryKey: triesKey(id),
        enabled,
        queryFn: async () => {
            const next = await listTries(id);
            const before = queries.getQueryData<Tries>(triesKey(id));
            return {
                ...next,
                tries: next.tries.map((item) =>
                    keepLink(
                        item,
                        before?.tries.find((other) => other.id === item.id),
                    ),
                ),
            };
        },
        refetchInterval: ({ state }) =>
            state.data?.tries.some(({ status }) => status === 'QUEUED')
                ? 3_000
                : false,
        staleTime: Infinity,
        gcTime: 0,
        refetchOnWindowFocus: false,
    });
}

/** Sends one recording. After a lost connection the same one can be sent again and counts once. */
export function useSendTry(id: string, turn: number) {
    const queries = useQueryClient();
    const stored = useRef<{ wav: Blob; key: string } | null>(null);
    return useMutation({
        networkMode: 'always',
        mutationFn: async (wav: Blob) => {
            if (stored.current?.wav !== wav) {
                const form = await prepareTry(id, turn);
                await sendToStorage(form, wav);
                stored.current = { wav, key: form.key };
            }
            try {
                return await sendTry(id, turn, stored.current.key);
            } catch (error) {
                // With an answer from the server this upload is over. Without one it may be a try already.
                if (error instanceof ApiError && error.status !== null)
                    stored.current = null;
                throw error;
            }
        },
        onSuccess: (sent) =>
            queries.setQueryData<Tries>(
                triesKey(id),
                (now) =>
                    now && {
                        ...now,
                        tries: [
                            ...now.tries.filter((item) => item.id !== sent.id),
                            sent,
                        ],
                    },
            ),
        // After a refusal too: another tab may have used the last one. Nobody waits for this answer,
        // which does not come while the connection is lost.
        onSettled: () => {
            void queries.invalidateQueries({ queryKey: triesKey(id) });
        },
    });
}

export const useBetterVoice = (id: string, turn: number) =>
    useMutation({
        networkMode: 'always',
        mutationFn: () => getBetterVoice(id, turn),
    });
