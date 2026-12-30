import type { Heard } from '../engine/hearing';

type Speaker = {
    media: MediaStreamTrack;
    player: HTMLAudioElement;
    source: MediaStreamAudioSourceNode;
    gain: GainNode;
    pan: StereoPannerNode;
    meter: AnalyserNode;
};

/** Plays voices from where the people are. */
export function createSpeakers() {
    let context: AudioContext | undefined;
    let out: GainNode | undefined;
    let muted = false;
    const samples = new Float32Array(512);
    const speakers = new Map<string, Speaker>();

    function open(media: MediaStreamTrack): Speaker {
        if (!context) {
            context = new AudioContext();
            out = new GainNode(context, { gain: muted ? 0 : 1 });
            out.connect(context.destination);
        }
        const stream = new MediaStream([media]);
        // Chrome hands over nothing from the network unless an element plays it as well.
        const player = new Audio();
        player.muted = true;
        player.srcObject = stream;
        const source = context.createMediaStreamSource(stream);
        const gain = new GainNode(context, { gain: 0 });
        const pan = new StereoPannerNode(context, { pan: 0 });
        const meter = new AnalyserNode(context, { fftSize: samples.length });
        source.connect(gain).connect(pan).connect(out!);
        source.connect(meter);
        return { media, player, source, gain, pan, meter };
    }

    function close({ player, source, gain, pan, meter }: Speaker) {
        player.srcObject = null;
        for (const node of [source, gain, pan, meter]) node.disconnect();
    }

    return {
        /** Everything there is to hear. */
        play(tracks: Record<string, MediaStreamTrack>) {
            for (const [id, speaker] of speakers)
                if (tracks[id] !== speaker.media) {
                    close(speaker);
                    speakers.delete(id);
                }
            for (const [id, media] of Object.entries(tracks))
                if (!speakers.has(id)) speakers.set(id, open(media));
        },
        place(id: string, { volume, pan }: Heard) {
            const speaker = speakers.get(id);
            if (!speaker || !context) return;
            const now = context.currentTime;
            speaker.gain.gain.setTargetAtTime(volume, now, 0.1);
            speaker.pan.pan.setTargetAtTime(pan, now, 0.1);
        },
        /** How loud everybody talks, from 0 to 1, however far away they are. */
        levels() {
            const levels: Record<string, number> = {};
            for (const [id, { meter }] of speakers) {
                meter.getFloatTimeDomainData(samples);
                const sum = samples.reduce((all, one) => all + one * one, 0);
                levels[id] = Math.sqrt(sum / samples.length);
            }
            return levels;
        },
        /** Call on every gesture: browsers allow sound only after one. */
        resume: () => void context?.resume(),
        mute(value: boolean) {
            muted = value;
            if (out) out.gain.value = muted ? 0 : 1;
        },
        stop() {
            speakers.forEach(close);
            speakers.clear();
            void context?.close();
            context = out = undefined;
        },
    };
}

export type Speakers = ReturnType<typeof createSpeakers>;
