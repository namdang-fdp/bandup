import {
    useEffect,
    useEffectEvent,
    useRef,
    useState,
    type SyntheticEvent,
} from 'react';
import { useRenewedMedia } from './use-renewed-media';

/** Where a sentence is in the recording. Null when nobody could tell. */
export type Marks = { startMs: number | null; endMs: number | null };

const before = 0.15;
const after = 0.25;

/**
 * The seconds to play for one sentence: a little more than its marks, so no sound is cut off, but
 * nothing of its neighbours. Without marks it is all there is between the neighbours that have them.
 */
export function spanOf(sentences: Marks[], index: number) {
    const { startMs, endMs } = sentences[index];
    const earlier = sentences.slice(0, index).findLast((one) => one.endMs);
    const later = sentences
        .slice(index + 1)
        .find((one) => one.startMs !== null);
    const from = (earlier?.endMs ?? 0) / 1000;
    const to = later ? later.startMs! / 1000 : Infinity;
    return {
        start:
            startMs === null ? from : Math.max(from, startMs / 1000 - before),
        end: endMs === null ? to : Math.min(to, endMs / 1000 + after),
    };
}

/** Kept for the next clip. */
let lastRate = 1;

/**
 * Plays one sentence of a recording and stops at its end. Give `media` to a MediaScreen, the rest
 * to SentenceControls. Whoever opens another sentence calls `play(index)` in the same click, or
 * `stop()` to stay silent.
 */
export function useSentencePlayer({
    url,
    sentences,
    index,
    renew,
    startRate = lastRate,
}: {
    url: string;
    sentences: Marks[];
    index: number;
    /** The speed at first. Without it, the one chosen last. */
    startRate?: number;
    /** Asks for new links: they stop working after an hour. */
    renew: () => unknown;
}) {
    const ref = useRef<HTMLMediaElement>(null);
    const first = spanOf(sentences, index);
    const span = useRef(first);
    // The browser forgets the place and the speed when it loads a new link.
    const place = useRef(first.start);
    const [rate, setRate] = useState(startRate);
    const [playing, setPlaying] = useState(false);
    const { broken, retry, onError } = useRenewedMedia(url, renew);

    function resume() {
        setPlaying(true);
        // A dead link reports itself through onError.
        ref.current!.play().catch(() => {});
    }
    function stop() {
        setPlaying(false);
        ref.current!.pause();
    }
    function seek(seconds: number) {
        place.current = seconds;
        ref.current!.currentTime = seconds;
    }
    /** Another sentence, or any other part of the recording. */
    function play(which: number | ReturnType<typeof spanOf> = index) {
        span.current =
            typeof which === 'number' ? spanOf(sentences, which) : which;
        seek(span.current.start);
        resume();
    }
    function toggle() {
        if (playing) return stop();
        const { start, end } = (span.current = spanOf(sentences, index));
        const over = ref.current!.ended || place.current >= end;
        if (over || place.current < start) seek(start);
        resume();
    }

    function follow() {
        const media = ref.current;
        // A new link reports the start before it has loaded.
        if (!media?.readyState || media.error) return;
        place.current = media.currentTime;
        if (playing && media.currentTime >= span.current.end) stop();
    }
    const onFrame = useEffectEvent(follow);
    // The browser itself tells the time only four times a second, too late to stop on a word.
    useEffect(() => {
        if (!playing) return;
        let frame = requestAnimationFrame(function next() {
            onFrame();
            frame = requestAnimationFrame(next);
        });
        return () => cancelAnimationFrame(frame);
    }, [playing]);

    return {
        playing,
        broken,
        retry,
        play,
        stop,
        toggle,
        rate,
        changeRate(value: number) {
            lastRate = value;
            setRate(value);
            ref.current!.playbackRate = value;
        },
        media: {
            ref,
            src: url,
            onError,
            // Frames stop in a tab nobody looks at, this does not.
            onTimeUpdate: follow,
            onLoadedMetadata({
                currentTarget,
            }: SyntheticEvent<HTMLMediaElement>) {
                currentTarget.playbackRate = rate;
                currentTarget.currentTime = place.current;
                if (playing) resume();
            },
            // Headphones and the keys of a keyboard play and pause too.
            onPlay: () => setPlaying(true),
            onPause({ currentTarget }: SyntheticEvent<HTMLMediaElement>) {
                // Not the learner's doing: the link failed, and playing goes on with the next.
                if (!currentTarget.error) setPlaying(false);
            },
        },
    };
}

export type SentencePlayer = ReturnType<typeof useSentencePlayer>;
