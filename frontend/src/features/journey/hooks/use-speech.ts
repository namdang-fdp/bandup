'use client';

/** The microphone for choosing between known sentences. No score, no "you said it wrong". */
import { useEffect, useRef, useState } from 'react';
import type { Out } from '../engine/asr.worker';
import { pick } from '../logic/grade';

/** Where the model lies; see scripts/journey-asr.sh. */
const BASE = process.env.NEXT_PUBLIC_ASR_BASE || '/asr';
const LONGEST_MS = 8000;

export type SpeechState = 'idle' | 'loading' | 'listening' | 'thinking' | 'off';

/** One worker for the whole visit: the model is loaded once. */
let worker: Worker | undefined;
let ready: Promise<void> | undefined;
const watchers = new Set<(message: Out) => void>();

function engine() {
    if (!worker) {
        worker = new Worker(
            new URL('../engine/asr.worker.ts', import.meta.url),
            { type: 'module' },
        );
        worker.onmessage = ({ data }: MessageEvent<Out>) =>
            watchers.forEach((w) => w(data));
    }
    ready ??= new Promise<void>((done, failed) => {
        const watch = (message: Out) => {
            if (message.type !== 'ready' && message.type !== 'failed') return;
            watchers.delete(watch);
            if (message.type === 'ready') done();
            else {
                ready = undefined;
                failed(new Error('model'));
            }
        };
        watchers.add(watch);
        worker!.postMessage({
            type: 'load',
            base: new URL(BASE, location.href).href,
        });
    });
    return ready;
}

/** The recording as the model wants it: one channel at 16 kHz. */
async function samples(recording: Blob) {
    const context = new AudioContext();
    try {
        const sound = await context.decodeAudioData(
            await recording.arrayBuffer(),
        );
        const out = new OfflineAudioContext(
            1,
            Math.ceil(sound.duration * 16_000),
            16_000,
        );
        const source = new AudioBufferSourceNode(out, { buffer: sound });
        source.connect(out.destination);
        source.start();
        return (await out.startRendering()).getChannelData(0);
    } finally {
        void context.close();
    }
}

export function useSpeech(
    sentences: string[],
    onPick: (index: number) => void,
) {
    const [state, setState] = useState<SpeechState>('idle');
    const [progress, setProgress] = useState(0);
    const [heard, setHeard] = useState('');
    const [misses, setMisses] = useState(0);
    const recorder = useRef<MediaRecorder>(null);
    const gone = useRef(false);

    useEffect(() => {
        gone.current = false;
        return () => {
            gone.current = true;
            const active = recorder.current;
            if (active?.state === 'recording') active.stop();
        };
    }, []);

    function answer(text: string) {
        if (gone.current) return;
        setHeard(text);
        const index = pick(text, sentences);
        if (index >= 0) {
            setState('idle');
            onPick(index);
            return;
        }
        setMisses(misses + 1);
        // Twice not understood: the sentences are there to be chosen.
        setState(misses + 1 >= 2 ? 'off' : 'idle');
    }

    async function record() {
        let stream: MediaStream | undefined;
        try {
            stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            setState('loading');
            const watch = (m: Out) =>
                m.type === 'progress' && setProgress(m.percent);
            watchers.add(watch);
            try {
                await engine();
            } finally {
                watchers.delete(watch);
            }
            if (gone.current)
                return stream.getTracks().forEach((t) => t.stop());
            const chunks: Blob[] = [];
            const active = new MediaRecorder(stream);
            recorder.current = active;
            const microphone = stream;
            const timer = setTimeout(
                () => active.state === 'recording' && active.stop(),
                LONGEST_MS,
            );
            active.ondataavailable = (e) => chunks.push(e.data);
            active.onstop = async () => {
                clearTimeout(timer);
                microphone.getTracks().forEach((t) => t.stop());
                if (gone.current) return;
                setState('thinking');
                try {
                    const pcm = await samples(
                        new Blob(chunks, { type: active.mimeType }),
                    );
                    const result = (m: Out) => {
                        if (m.type !== 'heard' && m.type !== 'failed') return;
                        watchers.delete(result);
                        if (m.type === 'heard') answer(m.text);
                        else setState('off');
                    };
                    watchers.add(result);
                    worker!.postMessage({ type: 'hear', pcm }, [pcm.buffer]);
                } catch {
                    setState('off');
                }
            };
            active.start();
            setState('listening');
        } catch {
            // No microphone, no permission or no model: choose instead.
            stream?.getTracks().forEach((t) => t.stop());
            setState('off');
        }
    }

    return {
        state,
        progress,
        heard,
        missed: misses > 0,
        toggle() {
            if (state === 'listening') recorder.current?.stop();
            else if (state === 'idle') void record();
        },
    };
}
