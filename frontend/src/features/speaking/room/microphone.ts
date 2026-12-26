import { createResampler } from './resample';

export type MicProblem = 'denied' | 'missing' | 'failed' | 'lost';
export class MicError extends Error {
    constructor(readonly problem: MicProblem) {
        super(problem);
    }
}
const problems: Record<string, MicProblem> = {
    NotAllowedError: 'denied',
    SecurityError: 'denied',
    NotFoundError: 'missing',
    OverconstrainedError: 'missing',
};

/** Some browsers name a blocked microphone like a broken one. */
async function blocked() {
    try {
        const name = 'microphone' as PermissionName;
        return (await navigator.permissions.query({ name })).state === 'denied';
    } catch {
        return false;
    }
}

export type Microphone = Awaited<ReturnType<typeof openMicrophone>>;

/** Listens until it is closed. Nothing is kept here: each piece goes to `onSound` once. */
export async function openMicrophone(
    context: AudioContext,
    deviceId?: string | null,
) {
    let stream: MediaStream;
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                channelCount: 1,
                // The examiner comes out of the same computer.
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
                // Not "exact": the one from yesterday may be in a drawer.
                ...(deviceId && { deviceId: { ideal: deviceId } }),
            },
        });
    } catch (error) {
        // Also without mediaDevices at all, on a page that is not secure.
        const known = problems[(error as Error)?.name];
        throw new MicError(known ?? ((await blocked()) ? 'denied' : 'failed'));
    }
    const close = () => {
        stream.getTracks().forEach((track) => track.stop());
        source?.disconnect();
        node?.disconnect();
    };
    let source: MediaStreamAudioSourceNode | undefined;
    let node: AudioWorkletNode | undefined;
    let level = 0;
    let onSound: ((pcm: Int16Array) => void) | undefined;
    let onLost: (() => void) | undefined;
    try {
        await context.audioWorklet.addModule('/recorder-worklet.js');
        node = new AudioWorkletNode(context, 'recorder');
        const resample = createResampler(context.sampleRate);
        node.port.onmessage = ({ data }: MessageEvent<Float32Array>) => {
            const power = data.reduce((sum, x) => sum + x * x, 0) / data.length;
            // Speech is about 0.02 to 0.2, and this makes it fill a meter.
            level = Math.min(1, Math.sqrt(power) * 6);
            onSound?.(resample(data));
        };
        source = context.createMediaStreamSource(stream);
        source.connect(node);
        // It stays silent, but a browser may skip what leads nowhere.
        node.connect(context.destination);
    } catch {
        close();
        throw new MicError('failed');
    }
    // Unplugged, or taken away in the settings of the browser.
    stream.getAudioTracks()[0].onended = () => onLost?.();
    return {
        /** How loud it is now, 0 to 1. */
        level: () => level,
        deviceId: stream.getAudioTracks()[0].getSettings().deviceId,
        listen(sound: typeof onSound, lost?: typeof onLost) {
            onSound = sound;
            onLost = lost;
        },
        close,
    };
}

/** The microphones to choose from. Browsers give their names only after the first permission. */
export async function microphones() {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter(({ kind, label }) => kind === 'audioinput' && label);
}
