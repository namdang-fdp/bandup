/** The noises only this street has. All of them are made here; there are no files. */
import { createNoises } from '@/features/town/engine/noises';
import type { ToyKind } from '../chapter';

/** Heard while Nam runs: a bass line in E minor and a plucked tune over it. */
const BASS = [82.4, 82.4, 98, 82.4, 110, 110, 98, 92.5];
const TUNE = [
    659, 0, 784, 880, 0, 784, 659, 0, 587, 0, 659, 784, 0, 659, 587, 494,
];
/** Seconds for half a beat. */
const HALF = 0.19;
/** How far ahead notes are planned. */
const AHEAD = 0.3;

/** A birthday, a little wistful. */
const BOX = [784, 0, 880, 1047, 0, 988, 880, 0, 659, 0, 784, 880, 0, 784, 0, 0];

type Noise =
    | 'door'
    | 'drop'
    | 'write'
    | 'knock'
    | 'gate'
    | 'slam'
    | 'burst'
    | 'rustle'
    | 'whoosh'
    | 'splash'
    | 'dog'
    | 'jolt'
    | 'ding'
    | 'notice'
    | 'found'
    | 'scrape'
    | 'search'
    | 'rip'
    | 'zip'
    | 'engine'
    | ToyKind;

/** What a chapter makes its own noises with. Times are in seconds, loudness is from 0 to 1. */
export type SoundKit = {
    /** One note that slides, after `delay`. */
    tone: (
        from: number,
        to: number,
        delay: number,
        length: number,
        volume: number,
        type?: OscillatorType,
    ) => void;
    /** Air, water, paper: noise through a filter that slides. */
    hiss: (
        type: BiquadFilterType,
        from: number,
        to: number,
        length: number,
        volume: number,
        delay?: number,
    ) => void;
    /** A note of a tune, at a time of its clock. */
    pluck: (
        frequency: number,
        at: number,
        length: number,
        volume: number,
        type: OscillatorType,
    ) => void;
};
type Tunes = Record<
    string,
    /** `half` is the time for one step. */
    { half: number; note: (step: number, at: number) => void }
>;
export type MoreSound = (kit: SoundKit) => {
    noises?: Record<string, () => void>;
    tunes?: Tunes;
};

export function createStreetSound(more?: MoreSound) {
    let context: AudioContext | undefined;
    let out: GainNode;
    let white: AudioBuffer;
    let noises: ReturnType<typeof createNoises>;
    let muted = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let music: GainNode | undefined;
    let playing: string | undefined;
    /** Asked for before there was sound. */
    let wanted: string | undefined;

    function hiss(
        type: BiquadFilterType,
        from: number,
        to: number,
        length: number,
        volume: number,
        delay = 0,
    ) {
        const at = context!.currentTime + delay;
        const source = new AudioBufferSourceNode(context!, { buffer: white });
        const filter = new BiquadFilterNode(context!, {
            type,
            frequency: from,
        });
        filter.frequency.setValueAtTime(from, at);
        filter.frequency.exponentialRampToValueAtTime(to, at + length);
        const gain = new GainNode(context!, { gain: 0 });
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(volume, at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        source.connect(filter).connect(gain).connect(out);
        source.start(at, Math.random(), length + 0.05);
    }
    const tone = (
        from: number,
        to: number,
        delay: number,
        length: number,
        volume: number,
        type?: OscillatorType,
    ) => noises.tone(out, from, to, delay, length, volume, type);

    const PLAY: Record<Noise, () => void> = {
        knock: () => {
            for (const d of [0, 0.16, 0.32]) {
                tone(190, 90, d, 0.09, 0.5, 'triangle');
                hiss('lowpass', 900, 300, 0.05, 0.4, d);
            }
        },
        gate: () => {
            tone(310, 520, 0.4, 0.4, 0.05, 'sawtooth');
            tone(420, 300, 0.85, 0.3, 0.04, 'sawtooth');
            tone(120, 60, 0.36, 0.12, 0.4);
        },
        door: () => {
            tone(150, 80, 0, 0.1, 0.4);
            tone(260, 430, 0.12, 0.55, 0.045, 'sawtooth');
            hiss('lowpass', 500, 1800, 1.2, 0.28, 0.3);
        },
        drop: () => {
            tone(300, 210, 0, 0.35, 0.16);
            tone(900, 1500, 0.04, 0.09, 0.05);
        },
        write: () => {
            for (const d of [0, 0.09, 0.2])
                hiss('bandpass', 4200, 2600, 0.07, 0.22, d);
            tone(1319, 1319, 0.34, 0.5, 0.06);
        },
        slam: () => {
            tone(130, 40, 0, 0.3, 0.9);
            hiss('lowpass', 2400, 200, 0.25, 0.9);
        },
        burst: () => {
            tone(170, 50, 0, 0.22, 0.7);
            hiss('lowpass', 3000, 300, 0.4, 0.7);
            for (const d of [0.1, 0.19, 0.33])
                tone(260, 140, d, 0.07, 0.3, 'triangle');
        },
        rustle: () => {
            hiss('bandpass', 1400, 3800, 0.3, 0.5);
            hiss('bandpass', 3400, 1200, 0.35, 0.4, 0.22);
        },
        whoosh: () => hiss('bandpass', 500, 2600, 0.35, 0.35),
        splash: () => {
            hiss('bandpass', 2600, 700, 0.34, 0.6);
            for (const d of [0.12, 0.2, 0.31]) tone(700, 1500, d, 0.06, 0.05);
        },
        dog: () => {
            for (const d of [0, 0.24, 0.72, 0.95]) {
                tone(330, 620, d, 0.06, 0.18, 'sawtooth');
                tone(620, 210, d + 0.05, 0.12, 0.2, 'sawtooth');
                hiss('bandpass', 1200, 600, 0.14, 0.3, d);
            }
        },
        jolt: () => {
            tone(520, 1100, 0, 0.12, 0.1, 'triangle');
            tone(180, 90, 0.16, 0.12, 0.3);
        },
        ding: () => {
            tone(2093, 2093, 0, 1.3, 0.13);
            tone(5274, 5274, 0, 0.5, 0.03);
        },
        // Two plucked notes that ask
        notice: () => {
            tone(330, 330, 0, 0.16, 0.2, 'triangle');
            tone(494, 494, 0.14, 0.45, 0.2, 'triangle');
        },
        found: () => {
            for (const f of [165, 233, 330])
                tone(f, f * 0.97, 0, 0.7, 0.13, 'sawtooth');
            tone(110, 50, 0, 0.3, 0.6);
        },
        scrape: () => {
            hiss('lowpass', 700, 420, 0.26, 0.5);
            tone(95, 80, 0, 0.2, 0.12, 'sawtooth');
        },
        search: () => hiss('bandpass', 2200, 1300, 0.16, 0.16),
        rip: () => {
            hiss('highpass', 2600, 4200, 0.3, 0.34);
            hiss('bandpass', 1500, 2400, 0.3, 0.2);
        },
        zip: () => {
            for (let i = 0; i < 6; i++)
                hiss(
                    'bandpass',
                    2400 + i * 300,
                    2300 + i * 300,
                    0.04,
                    0.2,
                    i * 0.045,
                );
        },
        engine: () => {
            for (let i = 0; i < 26; i++)
                tone(
                    70 + i * 3,
                    50 + i * 2,
                    i * 0.085,
                    0.09,
                    0.26 - i * 0.008,
                    'sawtooth',
                );
        },
        chime: () =>
            [1047, 1319, 1568, 1175, 1760, 1319].forEach((f, i) => {
                tone(f, f, i * 0.13, 1.4, 0.07);
                tone(f * 2.76, f * 2.76, i * 0.13, 0.5, 0.015);
            }),
        cat: () => {
            noises.meow(out);
            setTimeout(
                () => context?.state === 'running' && noises.purr(out),
                700,
            );
        },
        machine: () => {
            tone(880, 880, 0, 0.08, 0.1, 'square');
            tone(150, 60, 0.34, 0.14, 0.6);
            for (const d of [0.62, 0.8, 0.91])
                tone(1300, 900, d, 0.06, 0.08, 'triangle');
        },
        radio: () =>
            [587, 659, 784, 880, 784, 659, 587].forEach((f, i) =>
                tone(f, f * 1.01, i * 0.22, 0.34, 0.09, 'triangle'),
            ),
        bike: () => noises.bell(out),
        lantern: () =>
            [784, 988, 1175].forEach((f, i) => tone(f, f, i * 0.09, 0.8, 0.08)),
    };

    function pluck(
        frequency: number,
        at: number,
        length: number,
        volume: number,
        type: OscillatorType,
    ) {
        const string = new OscillatorNode(context!, { type, frequency });
        const gain = new GainNode(context!, { gain: 0 });
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(volume, at + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        string.connect(gain).connect(music!);
        string.start(at);
        string.stop(at + length);
    }

    const TUNES: Tunes = {
        chase: {
            half: HALF,
            note(step, at) {
                pluck(
                    BASS[(step >> 2) % BASS.length] * (step % 4 === 2 ? 2 : 1),
                    at,
                    0.17,
                    0.3,
                    'triangle',
                );
                const high = TUNE[step % TUNE.length];
                if (high && step >= 16) pluck(high, at, 0.22, 0.07, 'square');
                if (step % 2)
                    hiss(
                        'highpass',
                        7000,
                        6000,
                        0.04,
                        0.05,
                        at - context!.currentTime,
                    );
            },
        },
        // A music box in the next room
        film: {
            half: 0.36,
            note(step, at) {
                const high = BOX[step % BOX.length];
                if (high) {
                    pluck(high, at, 1.3, 0.09, 'sine');
                    pluck(high * 3, at, 0.35, 0.012, 'sine');
                }
                if (step % 8 === 0)
                    pluck(
                        [131, 110, 147, 98][(step >> 3) % 4],
                        at,
                        2.4,
                        0.12,
                        'sine',
                    );
            },
        },
    };

    const own = more?.({ tone, hiss, pluck });
    const all: Record<string, (() => void) | undefined> = {
        ...PLAY,
        ...own?.noises,
    };
    const tunes: Tunes = { ...TUNES, ...own?.tunes };

    const level = () => (muted ? 0 : 0.7);
    return {
        /** Browsers allow sound only after a key or a click. */
        start() {
            if (context) return;
            if (typeof AudioContext === 'undefined') return;
            context = new AudioContext();
            out = new GainNode(context, { gain: level() });
            out.connect(context.destination);
            white = context.createBuffer(
                1,
                context.sampleRate * 2,
                context.sampleRate,
            );
            const data = white.getChannelData(0);
            for (let i = 0; i < data.length; i++)
                data[i] = Math.random() * 2 - 1;
            noises = createNoises(context, white);
            if (wanted) this.music(wanted);
        },
        play(name: string) {
            if (context?.state === 'running') all[name]?.();
        },
        /** Plays one of them, or stops: at once, or fading. */
        music(name: string | undefined, fade = 0.35) {
            wanted = name;
            if (!context || name === playing) return;
            clearInterval(timer);
            playing = name;
            music?.gain.cancelScheduledValues(context.currentTime);
            music?.gain.setTargetAtTime(0, context.currentTime, fade);
            if (!name) return;
            music = new GainNode(context, { gain: 0.5 });
            music.connect(out);
            const { half, note } = tunes[name];
            let step = 0;
            let next = context.currentTime + 0.05;
            timer = setInterval(() => {
                if (context?.state !== 'running') return;
                // A tab in the background falls behind; it goes on from now.
                next = Math.max(next, context.currentTime);
                for (; next < context.currentTime + AHEAD; next += half, step++)
                    note(step, next);
            }, 100);
        },
        hold(value: boolean) {
            // You can leave while it is starting.
            (value ? context?.suspend() : context?.resume())?.catch(() => {});
        },
        setMuted(value: boolean) {
            muted = value;
            if (context)
                out.gain.setTargetAtTime(level(), context.currentTime, 0.02);
        },
        dispose() {
            clearInterval(timer);
            timer = undefined;
            playing = undefined;
            music = undefined;
            void context?.close();
            context = undefined;
        },
    };
}
export type StreetSound = ReturnType<typeof createStreetSound>;
