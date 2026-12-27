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
    /** The button that was pressed: two examiners can have the same voice. */
    id: string | null;
    state: 'idle' | 'loading' | 'playing' | 'failed';
};
const silent: Playing = { id: null, state: 'idle' };

/** Plays the sample of one voice at a time. The newest click wins. */
export function useVoiceSample() {
    const queries = useQueryClient();
    const [playing, setPlaying] = useState<Playing>(silent);
    const audio = useRef<HTMLAudioElement | null>(null);
    const turn = useRef(0);

    const stop = useCallback(() => {
        turn.current++;
        audio.current?.pause();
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
        async (code: string, id: string) => {
            stop();
            const mine = turn.current;
            // Safari only lets a sound start that was touched in the click itself, and the link comes later.
            const sound = (audio.current ??= new Audio());
            sound.load();
            const tell = (state: Playing['state']) =>
                mine === turn.current &&
                setPlaying(state === 'idle' ? silent : { id, state });
            tell('loading');
            try {
                const url = await queries.fetchQuery({
                    queryKey: ['speaking', 'voice-sample', code],
                    queryFn: () => getVoiceSample(code),
                    // The link works for an hour.
                    staleTime: HOUR / 2,
                });
                if (mine !== turn.current) return;
                sound.src = url;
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
        toggle: (code: string, id = code) => {
            if (playing.id !== id || playing.state === 'failed')
                void play(code, id);
            // The first sample of a voice takes seconds. Who presses again wants to hear it, not to stop it.
            else if (playing.state === 'playing') stop();
        },
    };
}
export type VoiceSample = ReturnType<typeof useVoiceSample>;
