import { requestRecordingPermissionsAsync, useAudioStream } from 'expo-audio';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { createResampler } from '../../../../frontend/src/features/speaking/room/resample';
import type { MicProblem } from '~/features/listening/use-recorder';
import { speechRate } from '~/features/listening/recording';
import { focus } from '../../../modules/microphone';

/** The microphone, open for the whole visit. Nothing is kept: each piece goes to `onSound` once. */
export function useMicrophone(
    onSound: (pcm: Int16Array) => void,
    /** Taken away by a call or another app. */
    onLost: () => void,
) {
    const [open, setOpen] = useState(false);
    const [problem, setProblem] = useState<MicProblem>();
    const level = useRef(0);
    const resample = useRef<ReturnType<typeof createResampler>>(undefined);

    const { stream } = useAudioStream({
        sampleRate: speechRate,
        encoding: 'int16',
        onBuffer({ data, sampleRate }) {
            const sound = new Int16Array(data);
            const power =
                sound.reduce((sum, x) => sum + (x / 0x8000) ** 2, 0) /
                sound.length;
            // Speech is about 0.02 to 0.2, and this makes it fill a meter.
            level.current = Math.min(1, Math.sqrt(power) * 6);
            if (sampleRate === speechRate) return onSound(sound);
            resample.current ??= createResampler(sampleRate);
            onSound(
                resample.current(Float32Array.from(sound, (x) => x / 0x8000)),
            );
        },
    });

    function close(why?: MicProblem) {
        stream.stop();
        focus.release();
        level.current = 0;
        setOpen(false);
        setProblem(why);
    }
    /** Whether it is open now. */
    async function start() {
        setProblem(undefined);
        try {
            const { granted, canAskAgain } =
                await requestRecordingPermissionsAsync();
            const no = !granted
                ? canAskAgain
                    ? 'denied'
                    : 'blocked'
                : focus.hold()
                  ? undefined
                  : 'interrupted';
            if (no) {
                setProblem(no);
                return false;
            }
            await stream.start();
            setOpen(true);
            return true;
        } catch {
            close('failed');
            return false;
        }
    }

    const interrupt = useEffectEvent(() => {
        if (!open) return;
        close('interrupted');
        onLost();
    });
    useEffect(() => {
        const events = [
            focus.addListener('onLost', () => interrupt()),
            AppState.addEventListener('change', (state) => {
                // Android takes the microphone away from an app nobody sees.
                if (state === 'background') interrupt();
            }),
        ];
        return () => {
            events.forEach((event) => event.remove());
            // The stream ends with the page.
            focus.release();
        };
    }, []);

    return { open, problem, start, close, level };
}
