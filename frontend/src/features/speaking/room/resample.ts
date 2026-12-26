/** What the speech service listens to. */
export const SPEECH_RATE = 16_000;
/** Samples on each side of the one that is made. More would be cleaner than speech needs. */
const REACH = 16;

/**
 * Turns the sound of a microphone, often 48 kHz, into 16 kHz piece by piece. Everything above what
 * 16 kHz can hold is taken away first, or it would come back as a whistle.
 */
export function createResampler(rate: number) {
    const step = rate / SPEECH_RATE;
    const cut = Math.min(1, 1 / step) * 0.92;
    const width = REACH * Math.max(1, step);
    let kept = new Float32Array(0);
    /** Where the next sample is, counted from the start of what is kept. */
    let at = width;
    let started = false;

    const weight = (x: number) => {
        if (Math.abs(x) >= width) return 0;
        const window = 0.5 + 0.5 * Math.cos((Math.PI * x) / width);
        const y = Math.PI * x * cut;
        return window * cut * (Math.abs(y) < 1e-9 ? 1 : Math.sin(y) / y);
    };

    return (piece: Float32Array): Int16Array => {
        // Silence before the first sample, so that it has neighbours too.
        const before = started ? kept : new Float32Array(Math.ceil(width));
        started = true;
        const all = new Float32Array(before.length + piece.length);
        all.set(before);
        all.set(piece, before.length);
        const made: number[] = [];
        for (; at + width < all.length; at += step) {
            let sum = 0;
            for (let i = Math.ceil(at - width); i <= at + width; i++)
                sum += (all[i] ?? 0) * weight(i - at);
            made.push(Math.round(Math.max(-1, Math.min(1, sum)) * 0x7fff));
        }
        const start = Math.max(0, Math.floor(at - width));
        kept = all.slice(start);
        at -= start;
        return Int16Array.from(made);
    };
}
