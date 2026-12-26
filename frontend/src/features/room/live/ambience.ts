export const noises = ['rain', 'cafe', 'white'] as const;
export type Noise = (typeof noises)[number];

const seconds = 6;
/** Slow enough that no change of volume clicks. */
const glide = 0.15;

type Channel = { gain: GainNode; stop: () => void };

/**
 * Background sounds made on the spot: no files, so nothing to load and nobody to ask for a licence.
 * Browsers only allow sound after a click, so call `set` from one the first time.
 */
export class Ambience {
    private context: AudioContext | null = null;
    private readonly channels = new Map<Noise, Channel>();

    set(noise: Noise, volume: number) {
        if (!volume && !this.channels.has(noise)) return;
        const context = (this.context ??= new AudioContext());
        void context.resume();
        let channel = this.channels.get(noise);
        if (!channel) {
            const gain = context.createGain();
            gain.gain.value = 0;
            gain.connect(context.destination);
            channel = { gain, stop: players[noise](context, gain) };
            this.channels.set(noise, channel);
        }
        // Loudness is felt in steps, not in amplitude.
        channel.gain.gain.setTargetAtTime(
            volume ** 2,
            context.currentTime,
            glide,
        );
        if (volume) return;
        this.channels.delete(noise);
        const { stop, gain } = channel;
        setTimeout(() => {
            stop();
            gain.disconnect();
        }, glide * 6_000);
    }

    /** Two soft bells: rising when work begins, falling when it ends. */
    chime(begins: boolean) {
        const context = (this.context ??= new AudioContext());
        void context.resume();
        const notes = begins ? [523.25, 783.99] : [783.99, 523.25];
        notes.forEach((pitch, i) =>
            ring(context, context.destination, pitch, i * 0.22, 0.12, 1.4),
        );
    }

    close() {
        this.channels.forEach(({ stop }) => stop());
        this.channels.clear();
        void this.context?.close();
        this.context = null;
    }
}

/** A loop of noise. Each step moves a little from the last one when `smooth` is near 1. */
function hiss(context: AudioContext, smooth: number) {
    const length = context.sampleRate * seconds;
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (let side = 0; side < 2; side++) {
        const samples = buffer.getChannelData(side);
        let last = 0;
        for (let i = 0; i < length; i++) {
            last = smooth * last + (1 - smooth) * (Math.random() * 2 - 1);
            samples[i] = last;
        }
        // The end runs into the beginning, or every round would click.
        const seam = context.sampleRate / 4;
        for (let i = 0; i < seam; i++) {
            const part = i / seam;
            const end = length - seam + i;
            samples[end] = samples[end] * (1 - part) + samples[i] * part;
        }
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = 0.25;
    return source;
}

function filter(
    context: AudioContext,
    type: BiquadFilterType,
    frequency: number,
    q = 0.7,
) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
}

function ring(
    context: AudioContext,
    to: AudioNode,
    pitch: number,
    after: number,
    volume: number,
    length: number,
) {
    const start = context.currentTime + after;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.frequency.value = pitch;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    tone.connect(gain).connect(to);
    tone.start(start);
    tone.stop(start + length);
}

/** Runs `act` again and again after a random while. */
function sometimes(from: number, to: number, act: () => void) {
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
        timer = setTimeout(
            () => {
                act();
                next();
            },
            from + Math.random() * (to - from),
        );
    };
    next();
    return () => clearTimeout(timer);
}

const players: Record<
    Noise,
    (context: AudioContext, to: AudioNode) => () => void
> = {
    white(context, to) {
        const source = hiss(context, 0);
        const soft = filter(context, 'lowpass', 9_000);
        const level = context.createGain();
        level.gain.value = 0.22;
        source.connect(soft).connect(level).connect(to);
        source.start();
        return () => source.stop();
    },
    rain(context, to) {
        const falling = hiss(context, 0);
        const roof = hiss(context, 0.97);
        const level = context.createGain();
        level.gain.value = 0.28;
        falling
            .connect(filter(context, 'highpass', 900))
            .connect(filter(context, 'lowpass', 7_000))
            .connect(level)
            .connect(to);
        const low = context.createGain();
        low.gain.value = 2.2;
        roof.connect(filter(context, 'lowpass', 420))
            .connect(low)
            .connect(to);
        falling.start();
        roof.start(0, 1.7);
        // Drops on the sill.
        const drops = sometimes(60, 320, () =>
            ring(
                context,
                to,
                1_400 + Math.random() * 2_200,
                0,
                0.012 + Math.random() * 0.02,
                0.05,
            ),
        );
        return () => {
            drops();
            falling.stop();
            roof.stop();
        };
    },
    cafe(context, to) {
        // Many voices at once are noise around the pitch of speech that swells and ebbs.
        const sources = [
            [320, 0.11, 2.6],
            [620, 0.17, 1.9],
            [1_150, 0.23, 0.8],
        ].map(([pitch, pace, volume]) => {
            const source = hiss(context, 0.6);
            const swell = context.createGain();
            swell.gain.value = volume * 0.6;
            const wave = context.createOscillator();
            wave.frequency.value = pace;
            const depth = context.createGain();
            depth.gain.value = volume * 0.3;
            wave.connect(depth).connect(swell.gain);
            source
                .connect(filter(context, 'bandpass', pitch, 1.6))
                .connect(swell)
                .connect(to);
            source.start(0, Math.random() * 3);
            wave.start();
            return [source, wave];
        });
        // Cups and spoons.
        const cups = sometimes(1_800, 7_000, () => {
            const pitch = 2_300 + Math.random() * 1_600;
            ring(context, to, pitch, 0, 0.03, 0.25);
            ring(context, to, pitch * 1.52, 0.01, 0.018, 0.18);
        });
        return () => {
            cups();
            sources.flat().forEach((source) => source.stop());
        };
    },
};
