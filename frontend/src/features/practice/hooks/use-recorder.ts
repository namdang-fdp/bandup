import { useEffect, useRef, useState } from 'react';
import {
    isOver,
    levelsOf,
    maxSeconds,
    speechRate,
    toSpeechRate,
    toWav,
    trim,
    voiceIn,
} from '../utils/recording';

export type Recording = {
    wav: Blob;
    url: string;
    levels: number[];
    /** False when only silence was recorded, so there is nothing to score. */
    voice: boolean;
};
export type MicProblem = 'denied' | 'missing' | 'failed' | 'lost';

const problems: Record<string, MicProblem> = {
    NotAllowedError: 'denied',
    NotFoundError: 'missing',
};
/** People press the button on their last sound. */
const tail = 200;

type Options = {
    /** The longest recording. */
    seconds?: number;
    /**
     * An answer and not one sentence: thinking in silence does not end it, and one that was cut off
     * because the microphone went away is not handed over.
     */
    answer?: boolean;
    /** The microphone to prefer. Without it the one of the system. */
    device?: string | null;
};

/** Records one sentence. Stops by itself when it gets quiet, and after 20 seconds. */
export function useRecorder({
    seconds = maxSeconds,
    answer = false,
    device,
}: Options = {}) {
    const [phase, setPhase] = useState<'idle' | 'asking' | 'recording'>('idle');
    const [levels, setLevels] = useState<number[]>([]);
    const [problem, setProblem] = useState<MicProblem>();
    /** Ends what is going on now, without a recording. */
    const drop = useRef(() => {});
    const finish = useRef(() => {});

    function cancel() {
        drop.current();
        setPhase('idle');
        setLevels([]);
    }

    /** Called in a click: Safari allows no sound otherwise. */
    async function start(onDone: (recording: Recording) => void) {
        drop.current();
        setProblem(undefined);
        setLevels([]);
        setPhase('asking');

        let live = true;
        let stream: MediaStream | undefined;
        let context: AudioContext | undefined;
        const timers: ReturnType<typeof setTimeout>[] = [];
        function release() {
            live = false;
            timers.forEach(clearTimeout);
            stream?.getTracks().forEach((track) => track.stop());
            if (context?.state !== 'closed') void context?.close();
        }
        drop.current = release;

        try {
            context = new AudioContext();
            const { sampleRate } = context;
            stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    channelCount: 1,
                    ...(device && { deviceId: { ideal: device } }),
                },
            });
            // The learner may have left while the browser was asking.
            if (!live) return release();
            await context.audioWorklet.addModule('/recorder-worklet.js');
            await context.resume();
            if (!live) return;

            const pieces: Float32Array[] = [];
            const heard: number[] = [];
            const done = async () => {
                if (!live) return;
                release();
                try {
                    const all = new Float32Array(
                        pieces.reduce((sum, { length }) => sum + length, 0),
                    );
                    let at = 0;
                    for (const piece of pieces) {
                        all.set(piece, at);
                        at += piece.length;
                    }
                    if (!all.length) throw new Error('Nothing was recorded');
                    let left = false;
                    drop.current = () => (left = true);
                    const samples = trim(
                        await toSpeechRate(all, sampleRate),
                        speechRate,
                        seconds,
                    );
                    if (left) return;
                    const wav = toWav(samples);
                    setPhase('idle');
                    onDone({
                        wav,
                        url: URL.createObjectURL(wav),
                        levels: levelsOf(samples, speechRate),
                        voice: !!voiceIn(heard),
                    });
                } catch {
                    setPhase('idle');
                    setProblem('failed');
                }
            };
            finish.current = () => void timers.push(setTimeout(done, tail));

            const node = new AudioWorkletNode(context, 'recorder');
            node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
                if (!live) return;
                pieces.push(data);
                heard.push(...levelsOf(data, sampleRate));
                setLevels([...heard]);
                if (!answer && isOver(heard)) void done();
            };
            context.createMediaStreamSource(stream).connect(node);
            // It stays silent, but a browser may skip what leads nowhere.
            node.connect(context.destination);
            // A microphone that is unplugged or taken away.
            stream.getTracks()[0].onended = () => {
                if (!answer) return void done();
                if (!live) return;
                release();
                setPhase('idle');
                setProblem('lost');
            };
            timers.push(setTimeout(done, seconds * 1000));
            setPhase('recording');
        } catch (error) {
            if (!live) return;
            release();
            setPhase('idle');
            setProblem(problems[(error as Error)?.name] ?? 'failed');
        }
    }

    useEffect(() => () => drop.current(), []);

    return {
        phase,
        levels,
        problem,
        start,
        stop: () => finish.current(),
        cancel,
    };
}
