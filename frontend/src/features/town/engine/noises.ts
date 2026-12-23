/** What the string of the radio plays on: five notes, and again an octave up. */
const STRING = [293.7, 329.6, 392, 440, 493.9, 587.3, 659.3, 784];
const BEATS = [1, 1, 2, 1, 1, 2, 3, 1];
const BEAT = 0.52;
/** How far the tune moves: small steps, so it sounds like one. */
const MOVES = [-2, -1, -1, 1, 1, 2];

const pick = <T>(list: readonly T[]) =>
    list[Math.floor(Math.random() * list.length)];
export const between = (low: number, high: number) =>
    low + Math.random() * (high - low);

/**
 * Every sound of the lane, synthesised, so there are no audio files to license.
 * `to` is where it goes.
 */
export function createNoises(context: AudioContext, noise: AudioBuffer) {
    function tone(
        to: AudioNode,
        from: number,
        until: number,
        delay: number,
        length: number,
        volume: number,
        type: OscillatorType = 'sine',
    ) {
        const at = context.currentTime + delay;
        const voice = new OscillatorNode(context, { type, frequency: from });
        const gain = new GainNode(context, { gain: 0 });
        voice.frequency.setValueAtTime(from, at);
        voice.frequency.exponentialRampToValueAtTime(until, at + length);
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(
            volume,
            at + Math.min(0.015, length / 3),
        );
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        voice.connect(gain).connect(to);
        voice.start(at);
        voice.stop(at + length);
    }

    /** Noise that swells and dies down, once for each of `puffs`: when, how long, how loud. */
    function puff(
        to: AudioNode,
        frequency: number,
        Q: number,
        puffs: readonly (readonly [number, number, number])[],
    ) {
        const now = context.currentTime;
        const source = new AudioBufferSourceNode(context, {
            buffer: noise,
            loop: true,
        });
        const gain = new GainNode(context, { gain: 0 });
        let end = now;
        for (const [delay, length, volume] of puffs) {
            const at = now + delay;
            end = at + length;
            gain.gain.setValueAtTime(0, at);
            gain.gain.linearRampToValueAtTime(volume, at + length / 4);
            gain.gain.linearRampToValueAtTime(0, end);
        }
        source
            .connect(
                new BiquadFilterNode(context, {
                    type: 'bandpass',
                    frequency,
                    Q,
                }),
            )
            .connect(gain)
            .connect(to);
        source.start(now, Math.random());
        source.stop(end);
    }

    /** Goes on until the context closes. */
    function hiss(filter: BiquadFilterOptions) {
        const source = new AudioBufferSourceNode(context, {
            buffer: noise,
            loop: true,
        });
        source.start();
        return source.connect(new BiquadFilterNode(context, filter));
    }

    /** Moves `param` up and down by `depth`, for as long as the context lives. */
    function sway(param: AudioParam, depth: number, wave: OscillatorOptions) {
        const swell = new OscillatorNode(context, wave);
        swell.connect(new GainNode(context, { gain: depth })).connect(param);
        swell.start();
    }

    return {
        tone,
        breeze(to: AudioNode) {
            const gain = new GainNode(context, { gain: 0.035 });
            sway(gain.gain, 0.018, { frequency: 0.09 });
            hiss({ type: 'lowpass', frequency: 320 }).connect(gain).connect(to);
        },
        cicada(to: AudioNode) {
            const buzz = new GainNode(context, { gain: 0.5 });
            const gain = new GainNode(context, { gain: 0.03 });
            sway(buzz.gain, 0.5, { type: 'triangle', frequency: 42 });
            sway(gain.gain, 0.024, { frequency: 0.13 });
            hiss({ type: 'bandpass', frequency: 5200, Q: 9 })
                .connect(buzz)
                .connect(gain)
                .connect(to);
        },
        bird(to: AudioNode) {
            const base = between(2300, 3600);
            const chirps = 2 + Math.floor(between(0, 3));
            for (let i = 0; i < chirps; i++) {
                const until = base * between(1.15, 1.35);
                tone(to, base, until, i * 0.13, 0.09, 0.022);
            }
        },
        cricket(to: AudioNode) {
            for (let i = 0; i < 4; i++)
                tone(to, 4300, 4250, i * 0.055, 0.035, 0.009, 'triangle');
        },
        rooster(to: AudioNode) {
            const throat = new BiquadFilterNode(context, {
                type: 'bandpass',
                frequency: 1300,
                Q: 0.8,
            });
            throat.connect(to);
            for (const [from, until, delay, length] of [
                [480, 640, 0, 0.2],
                [620, 700, 0.26, 0.16],
                [600, 760, 0.47, 0.2],
                [820, 470, 0.72, 0.95],
            ])
                tone(throat, from, until, delay, length, 0.035, 'sawtooth');
        },
        /** On a bicycle: rung twice. */
        bell(to: AudioNode) {
            for (let i = 0; i < 7; i++)
                for (const pitch of [2100, 2100 * 1.48]) {
                    const delay = i * 0.075 + (i > 3 ? 0.22 : 0);
                    tone(to, pitch, pitch, delay, 0.28, 0.009);
                }
        },
        gecko(to: AudioNode) {
            for (let i = 0; i < 4; i++) {
                const delay = i * 0.72;
                tone(to, 950, 720, delay, 0.07, 0.03, 'square');
                tone(to, 620, 430, delay + 0.16, 0.22, 0.03, 'triangle');
            }
        },
        drop(to: AudioNode) {
            for (const [delay, volume] of [
                [0, 0.05],
                [0.16, 0.02],
                [0.32, 0.008],
            ])
                tone(to, 900, 1650, delay, 0.07, volume);
        },
        /** A spoon in a glass. */
        clink(to: AudioNode) {
            const pitch = between(2600, 3500);
            tone(to, pitch, pitch, 0, 0.35, 0.012);
            tone(to, pitch * 1.51, pitch * 1.5, 0.01, 0.22, 0.007);
        },
        /** The coffee machine. */
        steam(to: AudioNode) {
            puff(to, 3800, 0.8, [[0, 1.5, 0.03]]);
            puff(to, 3000, 0.8, [[1.6, 0.5, 0.02]]);
        },
        fridge(to: AudioNode) {
            const hum = new OscillatorNode(context, { frequency: 100 });
            hum.connect(new GainNode(context, { gain: 0.012 })).connect(to);
            hum.start();
        },
        meow(to: AudioNode) {
            tone(to, 520, 760, 0, 0.16, 0.08, 'triangle');
            tone(to, 760, 430, 0.14, 0.34, 0.08, 'triangle');
        },
        /** In and out twice, a little louder on the way in. */
        purr(to: AudioNode) {
            const puffs = [0, 1, 2, 3].flatMap((breath) =>
                Array.from({ length: 24 }, (_, i) => {
                    const swell = Math.sin(((i + 1) / 25) * Math.PI);
                    const volume = (breath % 2 ? 0.16 : 0.22) * swell;
                    return [breath * 1.15 + i * 0.04, 0.035, volume] as const;
                }),
            );
            puff(to, 150, 1.2, puffs);
        },
        /**
         * An old radio with a đàn bầu on it: one string, gliding from note to note and trembling
         * on the long ones. It makes up the tune, so it never repeats. Call what you get for the
         * next note: it tells for how many seconds that goes on.
         */
        radio(to: AudioNode) {
            const box = new BiquadFilterNode(context, {
                type: 'highpass',
                frequency: 420,
            });
            box.connect(
                new BiquadFilterNode(context, {
                    type: 'lowpass',
                    frequency: 2600,
                }),
            ).connect(to);
            const crackle = new AudioBufferSourceNode(context, {
                buffer: noise,
                loop: true,
            });
            crackle
                .connect(new GainNode(context, { gain: 0.012 }))
                .connect(box);
            crackle.start();

            let step = 3;
            let beat = 0;
            const string = new OscillatorNode(context, {
                type: 'triangle',
                frequency: STRING[step],
            });
            const gain = new GainNode(context, { gain: 0 });
            const hand = new OscillatorNode(context, { frequency: 5.6 });
            const tremble = new GainNode(context, { gain: 0 });
            hand.connect(tremble).connect(string.frequency);
            string.connect(gain).connect(box);
            string.start();
            hand.start();
            return () => {
                const beats = BEATS[beat++ % BEATS.length];
                const length = beats * BEAT;
                const now = context.currentTime;
                const last = STRING.length - 1;
                step = Math.max(0, Math.min(last, step + pick(MOVES)));
                // The end of a line comes to rest.
                if (beat % BEATS.length === 0) step = pick([0, 3, 5]);
                const pitch = STRING[step];
                const shake = beats > 1 ? pitch * 0.018 : 0;
                string.frequency.setTargetAtTime(pitch, now, 0.05);
                tremble.gain.setTargetAtTime(shake, now + 0.25, 0.1);
                gain.gain.cancelScheduledValues(now);
                gain.gain.setTargetAtTime(0.09, now, 0.012);
                gain.gain.setTargetAtTime(0.006, now + 0.08, length * 0.55);
                return length;
            };
        },
    };
}
