// The format that RecordingPolicy.java of the backend accepts: 16 kHz, 16-bit, mono. The numbers
// about voices are those of the site, where frontend/src/features/practice/utils/recording.ts is.

export const speechRate = 16_000;
export const maxSeconds = 20;
/** One level for this many seconds of sound. */
export const step = 0.05;
const stepSize = speechRate * step;

/** How loud each step is, from 0 to 1. */
export const levelsOf = (samples: Int16Array) =>
    Array.from({ length: Math.ceil(samples.length / stepSize) }, (_, i) => {
        const piece = samples.subarray(i * stepSize, (i + 1) * stepSize);
        return Math.sqrt(
            piece.reduce((sum, value) => sum + (value / 0x8000) ** 2, 0) /
                piece.length,
        );
    });

/** Quieter than this is nobody speaking, however quiet the room is. */
const quiet = 0.01;
/** A voice is at least this many times louder than the room. */
const aboveRoom = 3;

/** The steps from the first to after the last with a voice. Null while there is none. */
export function voiceIn(levels: number[]) {
    // Not the very quietest: a microphone often begins with a moment of nothing at all.
    const room = [...levels].sort((a, b) => a - b)[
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
export function trim(samples: Int16Array) {
    const voice = voiceIn(levelsOf(samples));
    const at = (seconds: number) =>
        Math.max(0, Math.round(seconds * speechRate));
    const start = voice ? at(voice.from * step - margin) : 0;
    const end = voice ? at(voice.to * step + margin) : samples.length;
    return samples.slice(start, Math.min(end, start + maxSeconds * speechRate));
}

export function join(pieces: Int16Array[]) {
    const all = new Int16Array(
        pieces.reduce((sum, { length }) => sum + length, 0),
    );
    let at = 0;
    for (const piece of pieces) {
        all.set(piece, at);
        at += piece.length;
    }
    return all;
}

/** Samples as the bytes of a WAV file. */
export function toWav(samples: Int16Array) {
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
    samples.forEach((sample, i) => view.setInt16(44 + i * 2, sample, true));
    return new Uint8Array(view.buffer);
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
