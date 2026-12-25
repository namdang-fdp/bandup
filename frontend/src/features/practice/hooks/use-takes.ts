import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@/lib/api/errors';
import type { SpokenSentence } from '../api/listening';
import { useScoreSpeech } from './use-listening';
import { useRecorder, type Recording } from './use-recorder';

/** The last recording of a sentence in this visit, and what became of it. */
export type Take = Recording & {
    /** The sentence as it was said. */
    text: string;
    scoring?: boolean;
    result?: SpokenSentence;
    error?: unknown;
};

/**
 * Records sentences and has them scored. While scoring is off or used up, recordings stay in the
 * browser.
 */
export function useTakes(clipId: string, speechScoring: boolean) {
    const recorder = useRecorder();
    const { mutateAsync } = useScoreSpeech(clipId);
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

    const urls = useRef<string[]>([]);
    useEffect(() => {
        const all = urls.current;
        return () => all.splice(0).forEach((url) => URL.revokeObjectURL(url));
    }, []);

    async function score(index: number, take: Take) {
        const change = (changes: Partial<Take>) =>
            setTakes((all) =>
                // It may have been said again meanwhile.
                all[index]?.url === take.url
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
                urls.current.push(recording.url);
                const take = { ...recording, text };
                setTakes((all) => ({ ...all, [index]: take }));
                if (recording.voice && !off && !limitedUntil)
                    void score(index, take);
            });
        },
    };
}

export type Takes = ReturnType<typeof useTakes>;
