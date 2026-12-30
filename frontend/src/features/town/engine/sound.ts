import { SILENT, type Heard, type Source } from './hearing';
import { between, createNoises } from './noises';
import type { Mood } from './sky';

const VOLUME = 0.8;
/** What is left of it while somebody talks to you. */
const DUCKED = 0.35;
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

/** How loud each of them would be right on top of you. The cat purrs lower than the wind, so it gets more. */
const LOUD: Record<Source, number> = { radio: 0.55, well: 1, cat: 2 };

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
    const alley = new GainNode(context, { gain: 1 });
    outdoors.connect(alley).connect(out);
    noises.breeze(outdoors);
    const cicadas = new GainNode(context, { gain: 0 });
    cicadas.connect(outdoors);
    noises.cicada(cicadas);

    const inside = new GainNode(context, { gain: 0 });
    inside.connect(out);
    noises.fridge(inside);

    const from = (): { gain: GainNode; pan: StereoPannerNode; now: Heard } => {
        const gain = new GainNode(context, { gain: 0 });
        const pan = new StereoPannerNode(context, { pan: 0 });
        gain.connect(pan).connect(out);
        return { gain, pan, now: SILENT };
    };
    const sources = { radio: from(), well: from(), cat: from() };
    return {
        context,
        out,
        noise,
        noises,
        outdoors,
        alley,
        cicadas,
        inside,
        indoors: false,
        sources,
    };
}

export function createSound() {
    let playing: ReturnType<typeof open> | undefined;
    let leave = () => {};
    let muted = false;
    let ducked = false;
    const volume = () => (muted ? 0 : ducked ? VOLUME * DUCKED : VOLUME);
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
            const here = (playing = open(volume()));
            const { context, noises, outdoors, inside, sources } = here;
            tune();

            const timers = new Set<ReturnType<typeof setTimeout>>();
            const after = (seconds: number, run: () => void) => {
                const timer = setTimeout(() => {
                    timers.delete(timer);
                    run();
                }, seconds * 1000);
                timers.add(timer);
            };
            const awake = () => context.state === 'running';
            /** Again and again, and only when there is somebody to hear it. */
            const every = (
                low: number,
                high: number,
                heard: () => boolean,
                run: () => void,
            ) =>
                after(between(low, high), () => {
                    if (awake() && heard()) run();
                    every(low, high, heard, run);
                });
            const near = (source: Source) => sources[source].now.volume > 0;
            const visiting = () => here.indoors;

            for (const [name, when, low, high] of CALLS)
                every(
                    low,
                    high,
                    () => mood === when,
                    () => noises[name](outdoors),
                );
            every(2.5, 7, visiting, () => noises.clink(inside));
            every(14, 22, visiting, () => noises.steam(inside));
            every(
                1.5,
                4,
                () => near('well'),
                () => noises.drop(sources.well.gain),
            );
            every(
                4.6,
                4.6,
                () => near('cat'),
                () => noises.purr(sources.cat.gain),
            );
            const play = noises.radio(sources.radio.gain);
            const tuneIn = () =>
                after(awake() && near('radio') ? play() : 1, tuneIn);
            tuneIn();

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
        /** Call every frame: it does something only when that changes. */
        setIndoors(value: boolean) {
            if (!playing || playing.indoors === value) return;
            const { context, outdoors, alley, inside } = playing;
            const now = context.currentTime;
            playing.indoors = value;
            outdoors.frequency.setTargetAtTime(value ? 500 : 20_000, now, 0.1);
            alley.gain.setTargetAtTime(value ? 0.6 : 1, now, 0.1);
            inside.gain.setTargetAtTime(value ? 1 : 0, now, 0.1);
        },
        /** Call every frame too. */
        hear(source: Source, heard: Heard) {
            if (!playing) return;
            const { context, sources } = playing;
            const { gain, pan, now } = sources[source];
            const same =
                Math.abs(heard.volume - now.volume) < 0.005 &&
                Math.abs(heard.pan - now.pan) < 0.005;
            // The last bit of fading out is small, and must not be left behind.
            if (same && (heard.volume || !now.volume)) return;
            const at = context.currentTime;
            gain.gain.setTargetAtTime(heard.volume * LOUD[source], at, 0.05);
            pan.pan.setTargetAtTime(heard.pan, at, 0.05);
            sources[source].now = heard;
        },
        meow() {
            playing?.noises.meow(playing.sources.cat.gain);
        },
        toggleMute() {
            muted = !muted;
            if (playing) playing.out.gain.value = volume();
            return muted;
        },
        /** Makes room for a voice. */
        duck(value: boolean) {
            if (ducked === value) return;
            ducked = value;
            playing?.out.gain.setTargetAtTime(
                volume(),
                playing.context.currentTime,
                0.15,
            );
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
