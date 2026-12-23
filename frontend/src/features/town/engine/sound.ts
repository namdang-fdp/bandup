import { between, createNoises } from './noises';
import type { Mood } from './sky';

const VOLUME = 0.8;
/** Five notes that always go together, then the first again an octave up. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

/** Heard now and then: when, and how many seconds apart. */
const CALLS = [
    ['bird', 'morning', 1.2, 3.5],
    ['bird', 'noon', 6, 12],
    ['bird', 'dusk', 4, 9],
    ['cricket', 'night', 0.9, 1.8],
    ['rooster', 'morning', 25, 45],
    ['bell', 'dusk', 25, 45],
    ['gecko', 'night', 30, 60],
] as const;

function open(volume: number) {
    const context = new AudioContext();
    const out = new GainNode(context, { gain: volume });
    out.connect(context.destination);
    const noise = context.createBuffer(
        1,
        context.sampleRate * 2,
        context.sampleRate,
    );
    noise
        .getChannelData(0)
        .forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));
    const noises = createNoises(context, noise);

    /** Everything that a wall would muffle. */
    const outdoors = new BiquadFilterNode(context, {
        type: 'lowpass',
        frequency: 20_000,
    });
    outdoors.connect(new GainNode(context, { gain: 1 })).connect(out);
    noises.breeze(outdoors);
    const cicadas = new GainNode(context, { gain: 0 });
    cicadas.connect(outdoors);
    noises.cicada(cicadas);
    return { context, out, noise, noises, outdoors, cicadas };
}

export function createSound() {
    let playing: ReturnType<typeof open> | undefined;
    let leave = () => {};
    let muted = false;
    let mood: Mood = 'morning';

    /** The cicadas never stop, so the time of day turns them up and down. */
    function tune() {
        if (!playing) return;
        const { context, cicadas } = playing;
        const loud = mood === 'noon' ? 1 : 0;
        cicadas.gain.setTargetAtTime(loud, context.currentTime, 0.6);
    }

    return {
        /** Call on every gesture: browsers allow sound only after one. */
        start() {
            if (playing) {
                void playing.context.resume();
                return;
            }
            playing = open(muted ? 0 : VOLUME);
            const { context, noises, outdoors } = playing;
            tune();

            const timers = new Set<ReturnType<typeof setTimeout>>();
            /** Again and again, and only when there is somebody to hear it. */
            const every = (low: number, high: number, run: () => void) => {
                const timer = setTimeout(
                    () => {
                        timers.delete(timer);
                        if (context.state === 'running') run();
                        every(low, high, run);
                    },
                    between(low, high) * 1000,
                );
                timers.add(timer);
            };
            for (const [name, when, low, high] of CALLS)
                every(low, high, () => {
                    if (mood === when) noises[name](outdoors);
                });

            const onTab = () =>
                void (document.hidden ? context.suspend() : context.resume());
            document.addEventListener('visibilitychange', onTab);

            leave = () => {
                timers.forEach(clearTimeout);
                document.removeEventListener('visibilitychange', onTab);
                void context.close();
                playing = undefined;
            };
        },
        stop() {
            leave();
            leave = () => {};
        },
        setMood(value: Mood) {
            mood = value;
            tune();
        },
        toggleMute() {
            muted = !muted;
            if (playing) playing.out.gain.value = muted ? 0 : VOLUME;
            return muted;
        },
        /** One square of the hopscotch, like a struck bell. */
        note(index: number) {
            if (!playing) return;
            const { noises, out } = playing;
            const pitch = SCALE[index];
            noises.tone(out, pitch, pitch, 0, 0.7, 0.13);
            noises.tone(out, pitch * 2, pitch * 2, 0, 0.35, 0.03);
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
