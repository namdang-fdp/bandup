import { requestRecordingPermissionsAsync, useAudioStream } from 'expo-audio';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { createResampler } from '../../../../frontend/src/features/speaking/room/resample';
import { focus } from '../../../modules/microphone';
import {
    isOver,
    join,
    levelsOf,
    maxSeconds,
    speechRate,
    toWav,
    trim,
    voiceIn,
} from './recording';

export type Recording = {
    wav: Uint8Array;
    levels: number[];
    /** False when only silence was recorded, so there is nothing to score. */
    voice: boolean;
};
export type MicProblem =
    | 'denied'
    /** Android asks no more. Only its settings can change that. */
    | 'blocked'
    | 'failed'
    /** A call, or the learner opened another app. */
    | 'interrupted';

/** People press the button on their last sound. */
const tail = 200;

type Run = {
    pieces: Int16Array[];
    heard: number[];
    resample?: ReturnType<typeof createResampler>;
    timers: ReturnType<typeof setTimeout>[];
    onDone: (recording: Recording) => void;
};

/** Records one sentence. Stops by itself when it gets quiet, and after 20 seconds. */
export function useRecorder() {
    const [phase, setPhase] = useState<'idle' | 'asking' | 'recording'>('idle');
    const [levels, setLevels] = useState<number[]>([]);
    const [problem, setProblem] = useState<MicProblem>();
    const run = useRef<Run | null>(null);

    const { stream } = useAudioStream({
        sampleRate: speechRate,
        encoding: 'int16',
        onBuffer({ data, sampleRate }) {
            const now = run.current;
            if (!now) return;
            const sound = new Int16Array(data);
            // Nearly every phone can record at this rate. One that cannot gives another.
            now.resample ??=
                sampleRate === speechRate
                    ? undefined
                    : createResampler(sampleRate);
            const piece = now.resample
                ? now.resample(Float32Array.from(sound, (one) => one / 0x8000))
                : sound;
            now.pieces.push(piece);
            now.heard.push(...levelsOf(piece));
            setLevels([...now.heard]);
            if (isOver(now.heard)) finish();
        },
    });

    /** Lets go of the microphone, and gives back what was going on. */
    function release() {
        const now = run.current;
        run.current = null;
        now?.timers.forEach(clearTimeout);
        stream.stop();
        focus.release();
        setPhase('idle');
        return now;
    }
    function drop(problem?: MicProblem) {
        if (!run.current) return;
        release();
        setLevels([]);
        setProblem(problem);
    }
    function finish() {
        const now = release();
        if (!now) return;
        const samples = trim(join(now.pieces));
        if (!samples.length) return setProblem('failed');
        now.onDone({
            wav: toWav(samples),
            levels: levelsOf(samples),
            voice: !!voiceIn(now.heard),
        });
    }

    async function start(onDone: Run['onDone']) {
        drop();
        const now: Run = { pieces: [], heard: [], timers: [], onDone };
        run.current = now;
        setProblem(undefined);
        setLevels([]);
        setPhase('asking');
        try {
            const { granted, canAskAgain } =
                await requestRecordingPermissionsAsync();
            // The learner may have left while Android was asking.
            if (run.current !== now) return;
            if (!granted) return drop(canAskAgain ? 'denied' : 'blocked');
            if (!focus.hold()) return drop('interrupted');
            await stream.start();
            if (run.current !== now) return stream.stop();
            now.timers.push(setTimeout(finish, maxSeconds * 1000));
            setPhase('recording');
        } catch {
            if (run.current === now) drop('failed');
        }
    }

    const interrupt = useEffectEvent(() => {
        // The question of Android whether to allow the microphone is another app too.
        if (phase === 'recording') drop('interrupted');
    });
    useEffect(() => {
        const events = [
            focus.addListener('onLost', () => interrupt()),
            AppState.addEventListener('change', (state) => {
                if (state !== 'active') interrupt();
            }),
        ];
        return () => events.forEach((event) => event.remove());
    }, []);
    const leave = useEffectEvent(() => {
        if (!run.current) return;
        run.current.timers.forEach(clearTimeout);
        run.current = null;
        // The stream ends with the page.
        focus.release();
    });
    useEffect(() => () => leave(), []);

    return {
        phase,
        levels,
        problem,
        start,
        stop: () =>
            void run.current?.timers.push(setTimeout(() => finish(), tail)),
        cancel: () => drop(),
    };
}
