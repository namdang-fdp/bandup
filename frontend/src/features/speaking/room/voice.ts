import type { Say } from './protocol';

function bytesOf(base64: string) {
    const text = atob(base64);
    return Uint8Array.from(text, (char) => char.charCodeAt(0)).buffer;
}

export type Speech = {
    /** Milliseconds since the line began, as the ear hears it. */
    clock: () => number;
    /** For a voice that came without mouth shapes, 0 to 1. */
    loudness: () => number;
    stop: () => void;
};

/**
 * Speaks one line and calls `onDone` once at its end. Without a voice the line takes as long as
 * reading it would.
 */
export function speak(
    context: AudioContext,
    line: Say,
    onDone: () => void,
): Speech {
    let source: AudioBufferSourceNode | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    let start = performance.now();
    let heard: (() => number) | undefined;
    const meter = context.createAnalyser();
    meter.fftSize = 512;
    const wave = new Float32Array(meter.fftSize);

    const done = () => {
        if (over) return;
        over = true;
        clearTimeout(timer);
        onDone();
    };
    const read = () => {
        start = performance.now();
        timer = setTimeout(done, line.seconds * 1000);
    };

    if (line.audio === null) read();
    else
        context.decodeAudioData(bytesOf(line.audio)).then(
            (buffer) => {
                if (over) return;
                source = context.createBufferSource();
                source.buffer = buffer;
                source.connect(meter);
                meter.connect(context.destination);
                source.onended = done;
                // A moment ahead, so that the first sound is not cut.
                const begins = context.currentTime + 0.03;
                source.start(begins);
                // Bluetooth headphones are late, and the lips must be too.
                heard = () =>
                    context.currentTime -
                    begins -
                    (context.outputLatency || context.baseLatency || 0);
                // A tab that is not allowed to make sound never says that it is done.
                timer = setTimeout(done, (buffer.duration + 3) * 1000);
            },
            () => !over && read(),
        );

    return {
        clock: () =>
            line.audio === null
                ? performance.now() - start
                : Math.max(0, (heard?.() ?? 0) * 1000),
        loudness() {
            meter.getFloatTimeDomainData(wave);
            const power = wave.reduce((sum, x) => sum + x * x, 0) / wave.length;
            return Math.min(1, Math.sqrt(power) * 5);
        },
        stop() {
            over = true;
            clearTimeout(timer);
            source?.stop();
            source?.disconnect();
            meter.disconnect();
        },
    };
}
