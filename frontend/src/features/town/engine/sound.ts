const VOLUME = 0.8;
/** Five notes that always go together, then the first again an octave up. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

/** Everything is synthesised, so there are no audio files to license. */
export function createSound() {
    let playing:
        | { context: AudioContext; out: GainNode; noise: AudioBuffer }
        | undefined;
    let leave = () => {};
    let muted = false;
    let night = false;

    function tone(
        from: number,
        to: number,
        delay: number,
        length: number,
        volume: number,
        type: OscillatorType = 'sine',
    ) {
        if (!playing) return;
        const { context, out } = playing;
        const at = context.currentTime + delay;
        const voice = new OscillatorNode(context, { type, frequency: from });
        const gain = new GainNode(context, { gain: 0 });
        voice.frequency.exponentialRampToValueAtTime(to, at + length);
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(
            volume,
            at + Math.min(0.015, length / 3),
        );
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        voice.connect(gain).connect(out);
        voice.start(at);
        voice.stop(at + length);
    }

    function bird() {
        const base = 2300 + Math.random() * 1300;
        const chirps = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < chirps; i++) {
            const to = base * (1.15 + Math.random() * 0.2);
            tone(base, to, i * 0.13, 0.09, 0.022);
        }
    }

    function cricket() {
        for (let i = 0; i < 4; i++)
            tone(4300, 4250, i * 0.055, 0.035, 0.009, 'triangle');
    }

    function breeze(context: AudioContext, out: GainNode, noise: AudioBuffer) {
        const source = new AudioBufferSourceNode(context, {
            buffer: noise,
            loop: true,
        });
        const low = new BiquadFilterNode(context, {
            type: 'lowpass',
            frequency: 320,
        });
        const gain = new GainNode(context, { gain: 0.035 });
        const swell = new OscillatorNode(context, { frequency: 0.09 });
        swell
            .connect(new GainNode(context, { gain: 0.018 }))
            .connect(gain.gain);
        source.connect(low).connect(gain).connect(out);
        source.start();
        swell.start();
    }

    return {
        /** Call on every gesture: browsers allow sound only after one. */
        start() {
            if (playing) {
                void playing.context.resume();
                return;
            }
            const context = new AudioContext();
            const out = new GainNode(context, { gain: muted ? 0 : VOLUME });
            out.connect(context.destination);
            const noise = context.createBuffer(
                1,
                context.sampleRate * 2,
                context.sampleRate,
            );
            noise
                .getChannelData(0)
                .forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));
            playing = { context, out, noise };
            breeze(context, out, noise);

            let timer: ReturnType<typeof setTimeout>;
            const live = () => {
                if (context.state === 'running') (night ? cricket : bird)();
                const wait = night
                    ? 900 + Math.random() * 900
                    : 2200 + Math.random() * 5000;
                timer = setTimeout(live, wait);
            };
            live();

            const onTab = () =>
                void (document.hidden ? context.suspend() : context.resume());
            document.addEventListener('visibilitychange', onTab);

            leave = () => {
                clearTimeout(timer);
                document.removeEventListener('visibilitychange', onTab);
                void context.close();
                playing = undefined;
            };
        },
        stop() {
            leave();
            leave = () => {};
        },
        setNight(value: boolean) {
            night = value;
        },
        toggleMute() {
            muted = !muted;
            if (playing) playing.out.gain.value = muted ? 0 : VOLUME;
            return muted;
        },
        /** One square of the hopscotch, like a struck bell. */
        note(index: number) {
            const pitch = SCALE[index];
            tone(pitch, pitch, 0, 0.7, 0.13);
            tone(pitch * 2, pitch * 2, 0, 0.35, 0.03);
        },
        footstep(hard: boolean, running: boolean) {
            if (!playing) return;
            const { context, out, noise } = playing;
            const now = context.currentTime;
            const source = new AudioBufferSourceNode(context, {
                buffer: noise,
                playbackRate: 0.9 + Math.random() * 0.25,
            });
            const band = new BiquadFilterNode(context, {
                type: 'bandpass',
                frequency: (hard ? 950 : 480) + Math.random() * 120,
                Q: 1.1,
            });
            const gain = new GainNode(context, { gain: 0 });
            gain.gain.setValueAtTime(running ? 0.3 : 0.2, now);
            gain.gain.exponentialRampToValueAtTime(
                0.0001,
                now + (hard ? 0.07 : 0.1),
            );
            source.connect(band).connect(gain).connect(out);
            source.start(now, Math.random());
            source.stop(now + 0.12);
        },
    };
}
