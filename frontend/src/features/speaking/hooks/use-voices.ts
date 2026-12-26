import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { getVoiceSample, listVoices } from '../api/speaking';

const HOUR = 60 * 60_000;

export const useVoices = () =>
    useQuery({
        queryKey: ['speaking', 'voices'],
        queryFn: listVoices,
        staleTime: HOUR,
    });

type Playing = {
    code: string | null;
    state: 'idle' | 'loading' | 'playing' | 'failed';
};
const silent: Playing = { code: null, state: 'idle' };

/** Plays the sample of one voice at a time. The newest click wins. */
export function useVoiceSample() {
    const queries = useQueryClient();
    const [playing, setPlaying] = useState<Playing>(silent);
    const audio = useRef<HTMLAudioElement | null>(null);
    const turn = useRef(0);

    const stop = useCallback(() => {
        turn.current++;
        audio.current?.pause();
        audio.current = null;
        setPlaying(silent);
    }, []);
    useEffect(
        () => () => {
            turn.current++;
            audio.current?.pause();
        },
        [],
    );

    const play = useCallback(
        async (code: string) => {
            stop();
            const mine = turn.current;
            const tell = (state: Playing['state']) =>
                mine === turn.current &&
                setPlaying(state === 'idle' ? silent : { code, state });
            tell('loading');
            try {
                const url = await queries.fetchQuery({
                    queryKey: ['speaking', 'voice-sample', code],
                    queryFn: () => getVoiceSample(code),
                    // The link works for an hour.
                    staleTime: HOUR / 2,
                });
                if (mine !== turn.current) return;
                const sound = new Audio(url);
                audio.current = sound;
                sound.onended = () => tell('idle');
                sound.onerror = () => tell('failed');
                await sound.play();
                tell('playing');
            } catch {
                tell('failed');
            }
        },
        [queries, stop],
    );
    return {
        ...playing,
        stop,
        toggle: (code: string) =>
            playing.code === code && playing.state !== 'failed'
                ? stop()
                : void play(code),
    };
}
export type VoiceSample = ReturnType<typeof useVoiceSample>;
