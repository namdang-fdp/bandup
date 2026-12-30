// The format that RecordingPolicy.java of the backend accepts: 16 kHz, 16-bit, mono.

export const speechRate = 16_000;
export const maxSeconds = 20;
/** One level for this many seconds of sound. */
export const step = 0.05;

/** How loud each step is, from 0 to 1. */
export function levelsOf(samples: Float32Array, rate: number) {
    const size = Math.round(rate * step);
    return Array.from({ length: Math.ceil(samples.length / size) }, (_, i) => {
        const piece = samples.subarray(i * size, (i + 1) * size);
        return Math.sqrt(
            piece.reduce((sum, value) => sum + value * value, 0) / piece.length,
        );
    });
}

/** Quieter than this is nobody speaking, however quiet the room is. */
const quiet = 0.01;
/** A voice is at least this many times louder than the room. */
const aboveRoom = 3;

/** The steps from the first to after the last with a voice. Null while there is none. */
export function voiceIn(levels: number[]) {
    // Not the very quietest: a microphone often begins with a moment of nothing at all.
    const room = levels.toSorted((a, b) => a - b)[
        Math.floor(levels.length / 10)
    ];
    const isVoice = (level: number) =>
        level > Math.max(quiet, room * aboveRoom);
    const from = levels.findIndex(isVoice);
    return from < 0 ? null : { from, to: levels.findLastIndex(isVoice) + 1 };
}

const silenceToEnd = 1.5;
const silenceToGiveUp = 8;

/** Whether the learner has finished, or never began. */
export function isOver(levels: number[]) {
    const voice = voiceIn(levels);
    const silence = (levels.length - (voice?.to ?? 0)) * step;
    return silence >= (voice ? silenceToEnd : silenceToGiveUp);
}

/** Kept around the voice: the last consonant of a sentence is quiet, and it is what gets scored. */
const margin = 0.5;

/** Without the silence before and after the voice, and never too long to be accepted. */
export function trim(
    samples: Float32Array,
    rate: number,
    seconds = maxSeconds,
) {
    const voice = voiceIn(levelsOf(samples, rate));
    const at = (seconds: number) => Math.max(0, Math.round(seconds * rate));
    const start = voice ? at(voice.from * step - margin) : 0;
    const end = voice ? at(voice.to * step + margin) : samples.length;
    return samples.slice(start, Math.min(end, start + seconds * rate));
}

/** Browsers record at the rate of the microphone, often 48 kHz. */
export async function toSpeechRate(samples: Float32Array, rate: number) {
    if (rate === speechRate) return samples;
    const length = Math.round((samples.length * speechRate) / rate);
    const context = new OfflineAudioContext(1, length, speechRate);
    const buffer = context.createBuffer(1, samples.length, rate);
    buffer.copyToChannel(new Float32Array(samples), 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
    return (await context.startRendering()).getChannelData(0);
}

/** Samples at `speechRate` as a WAV file. */
export function toWav(samples: Float32Array) {
    const size = samples.length * 2;
    const view = new DataView(new ArrayBuffer(44 + size));
    const text = (at: number, value: string) =>
        [...value].forEach((char, i) =>
            view.setUint8(at + i, char.charCodeAt(0)),
        );
    text(0, 'RIFF');
    view.setUint32(4, 36 + size, true);
    text(8, 'WAVE');
    text(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, speechRate, true);
    view.setUint32(28, speechRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    text(36, 'data');
    view.setUint32(40, size, true);
    samples.forEach((sample, i) =>
        view.setInt16(
            44 + i * 2,
            Math.round(Math.max(-1, Math.min(1, sample)) * 0x7fff),
            true,
        ),
    );
    return new Blob([view], { type: 'audio/wav' });
}

/** `count` bars from 0 to 1 out of any number of levels, the loudest one full. */
export function barsOf(levels: number[], count: number) {
    const loudest = Math.max(...levels, quiet);
    return Array.from({ length: count }, (_, i) => {
        const from = Math.floor((i * levels.length) / count);
        const to = Math.max(from + 1, ((i + 1) * levels.length) / count);
        return Math.max(0, ...levels.slice(from, to)) / loudest;
    });
}
