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
    };
}
