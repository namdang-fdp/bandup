import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useExamText } from '@/components/exam/exam-labels';
import { ApiError } from '@/lib/api/errors';
import {
    checkSentence,
    getClip,
    listClips,
    type DictationClip,
} from '../api/dictations';

export const useClips = (testId: string) =>
    useQuery({
        queryKey: ['practice', 'clips', testId],
        queryFn: () => listClips(testId),
    });

/**
 * Asked for once per visit: every call gives new audio links, which would stop what is playing.
 * Not kept after it, because the checks made meanwhile are not in it.
 */
export const useClip = (testId: string, clipId: string) =>
    useQuery({
        queryKey: ['practice', 'clip', testId, clipId],
        queryFn: () => getClip(testId, clipId),
        staleTime: Infinity,
        gcTime: 0,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
    });

export const useCheck = (testId: string, clipId: string) =>
    useMutation({
        mutationFn: ({ index, text }: { index: number; text: string }) =>
            checkSentence(testId, clipId, index, text),
        // Offline it fails at once, instead of waiting in silence for the connection.
        networkMode: 'always',
        // Every reply of Spring changes the XSRF token, so a request that leaves at that very
        // moment carries an old one and is denied. The next one is not.
        retry: (failures, error) =>
            failures < 1 && error instanceof ApiError && error.status === 403,
        retryDelay: 0,
    });

/** "Phần 1, đoạn 2": clips are counted within their part. */
export function useClipName() {
    const t = useTranslations('practice.dictation');
    const { part } = useExamText();
    return (clip: DictationClip, clips: DictationClip[]) =>
        t('clip', {
            part: part(clip.partCode, false),
            number:
                clips
                    .filter(({ partCode }) => partCode === clip.partCode)
                    .indexOf(clip) + 1,
        });
}
