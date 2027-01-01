/** Every noise of the map is made here; only the voices are files. */

export type Effect =
    | 'tap'
    | 'right'
    | 'wrong'
    | 'clue'
    | 'page'
    | 'stamp'
    | 'step'
    | 'light'
    | 'win'
    | 'lose'
    | 'ring';

export function createJourneySound() {
    let context: AudioContext | undefined;
    let out: GainNode | undefined;
    let rain: GainNode | undefined;
    let radio: GainNode | undefined;
    let noise: AudioBuffer | undefined;
    let voice: HTMLAudioElement | undefined;
    let muted = false;
    let held = false;
    /** Ends the line that is being said. */
    let finish: (() => void) | undefined;
    let wanted = { rain: 0, radio: 0 };

    /** You left while it was starting: there is nothing left to hear. */
    const gone = () => {};

    /** Browsers allow sound only after a click, so this runs on the first one. */
    function start() {
        if (context) {
            if (context.state === 'suspended' && !held)
                context.resume().catch(gone);
            return;
        }
        if (typeof AudioContext === 'undefined') return;
        context = new AudioContext();
        out = new GainNode(context, { gain: muted ? 0 : 0.7 });
        out.connect(context.destination);
        noise = context.createBuffer(
            1,
            context.sampleRate * 2,
            context.sampleRate,
        );
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        rain = loop('lowpass', 1400, 0.5);
        radio = loop('bandpass', 2400, 0.8);
        level();
    }

    function loop(type: BiquadFilterType, frequency: number, Q: number) {
        const source = new AudioBufferSourceNode(context!, {
            buffer: noise,
            loop: true,
        });
        const filter = new BiquadFilterNode(context!, { type, frequency, Q });
        const gain = new GainNode(context!, { gain: 0 });
        source.connect(filter).connect(gain).connect(out!);
        source.start(0, Math.random());
        return gain;
    }

    /** The rain steps back while somebody talks. */
    function level() {
        if (!context) return;
        const now = context.currentTime;
        const quiet = voice && !voice.paused ? 0.35 : 1;
        rain!.gain.setTargetAtTime(wanted.rain * 0.16 * quiet, now, 0.3);
        radio!.gain.setTargetAtTime(wanted.radio * 0.22, now, 0.05);
    }

    function tone(
        from: number,
        to: number,
        delay: number,
        length: number,
        volume: number,
        type: OscillatorType = 'sine',
    ) {
        const at = context!.currentTime + delay;
        const osc = new OscillatorNode(context!, { type, frequency: from });
        const gain = new GainNode(context!, { gain: 0 });
        osc.frequency.setValueAtTime(from, at);
        osc.frequency.exponentialRampToValueAtTime(to, at + length);
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(volume, at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        osc.connect(gain).connect(out!);
        osc.start(at);
        osc.stop(at + length);
    }

    function puff(frequency: number, length: number, volume: number) {
        const at = context!.currentTime;
        const source = new AudioBufferSourceNode(context!, { buffer: noise });
        const filter = new BiquadFilterNode(context!, {
            type: 'bandpass',
            frequency,
            Q: 0.9,
        });
        const gain = new GainNode(context!, { gain: volume });
        gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
        source.connect(filter).connect(gain).connect(out!);
        source.start(at, Math.random(), length);
    }

    const EFFECTS: Record<Effect, () => void> = {
        tap: () => tone(620, 520, 0, 0.06, 0.12, 'triangle'),
        right: () => {
            tone(660, 660, 0, 0.14, 0.22, 'triangle');
            tone(990, 990, 0.09, 0.3, 0.2, 'triangle');
        },
        wrong: () => {
            tone(220, 160, 0, 0.18, 0.2, 'square');
            tone(160, 120, 0.12, 0.2, 0.14, 'square');
        },
        clue: () => {
            [523, 659, 784, 1047].forEach((f, i) =>
                tone(f, f, i * 0.08, 0.5, 0.14),
            );
        },
        page: () => puff(3200, 0.25, 0.5),
        stamp: () => {
            tone(140, 60, 0, 0.16, 0.5);
            puff(900, 0.09, 0.5);
        },
        step: () => puff(500, 0.05, 0.22),
        light: () => {
            puff(2000, 0.05, 0.3);
            tone(180, 90, 0, 0.3, 0.3);
        },
        win: () => {
            [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) =>
                tone(f, f, i * 0.13, 0.45, 0.2, 'triangle'),
            );
        },
        lose: () => {
            [392, 370, 330, 262].forEach((f, i) =>
                tone(f, f * 0.96, i * 0.22, 0.4, 0.18, 'sawtooth'),
            );
        },
        ring: () => {
            [0, 0.12, 0.24].forEach((d) => tone(1400, 1400, d, 0.08, 0.1));
        },
    };

    function hush() {
        voice?.pause();
        // A voice that waits is paused already, and would not tell.
        finish?.();
        finish = undefined;
    }

    return {
        start,
        effect(name: Effect) {
            if (context?.state === 'running') EFFECTS[name]();
        },
        /** How hard it rains and how loud the radio static is, from 0 to 1. */
        weather(rainNow: number, radioNow = 0) {
            wanted = { rain: rainNow, radio: radioNow };
            level();
        },
        setMuted(value: boolean) {
            muted = value;
            out?.gain.setTargetAtTime(
                muted ? 0 : 0.7,
                context!.currentTime,
                0.02,
            );
            if (voice) voice.muted = muted;
        },
        /**
         * Says one file. Resolves when it has been said, was stopped or cannot play,
         * with false when there was nothing to hear.
         */
        say(url: string, { rate = 1, volume = 1 } = {}): Promise<boolean> {
            hush();
            const audio = new Audio(url);
            voice = audio;
            audio.playbackRate = rate;
            audio.volume = volume;
            audio.muted = muted;
            return new Promise((done) => {
                const end = (heard: boolean) => () => {
                    if (voice === audio) voice = undefined;
                    level();
                    done(heard);
                };
                finish = end(true);
                audio.onended = end(true);
                audio.onpause = () => held || end(true)();
                audio.onerror = end(false);
                if (!held) audio.play().then(level, end(false));
            });
        },
        /** Changes how loud the voice is while it speaks: a bad phone line. */
        voiceVolume(volume: number) {
            if (voice) voice.volume = volume;
        },
        /** Everything waits, and goes on where it was. */
        hold(value: boolean) {
            if (held === value) return;
            held = value;
            if (value) {
                voice?.pause();
                context?.suspend().catch(gone);
            } else {
                context?.resume().catch(gone);
                // Refused, or gone meanwhile: the line counts as said.
                voice?.play().then(level, hush);
            }
        },
        hush,
        dispose() {
            hush();
            void context?.close();
            context = undefined;
        },
    };
}

export type JourneySound = ReturnType<typeof createJourneySound>;
