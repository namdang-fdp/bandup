import { useVideoPlayer, type VideoPlayer } from 'expo-video';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { spanOf, type Marks, type Span } from './span';

const jump = (player: VideoPlayer, seconds: number) => {
    player.currentTime = seconds;
};
const pace = (player: VideoPlayer, rate: number) => {
    player.playbackRate = rate;
};

/** Kept for the next clip. */
let lastRate = 1;

/** The time comes in steps, so a moment after the end is still this span. */
const slack = 0.5;

/**
 * Plays one sentence of a recording and stops at its end. Whoever opens another sentence calls
 * `play(index)` in the same press, or `stop()` to stay silent.
 */
export function useSentencePlayer({
    url,
    sentences,
    index,
    renew,
    startRate = lastRate,
}: {
    /** Null while there is nothing to play. */
    url: string | null;
    sentences: Marks[];
    index: number;
    /** The speed at first. Without it, the one chosen last. */
    startRate?: number;
    /** Asks for new links: they stop working after an hour. */
    renew?: () => Promise<unknown>;
}) {
    // Another link gives another player, which goes on where the one before was.
    const player = useVideoPlayer(url, (player) => {
        player.timeUpdateEventInterval = 0.05;
        // Exactly there, and not at the picture before it.
        player.seekTolerance = { toleranceBefore: 0, toleranceAfter: 0 };
        player.audioMixingMode = 'doNotMix';
    });
    const [rate, setRate] = useState(startRate);
    const [playing, setPlaying] = useState(false);
    const [broken, setBroken] = useState(false);
    const span = useRef<Span>(undefined);
    const place = useRef<number>(undefined);
    /** Until it has arrived, the player still tells the time of the place before. */
    const seeking = useRef(false);
    const renewed = useRef(0);

    function seek(seconds: number) {
        place.current = seconds;
        seeking.current = true;
        jump(player, seconds);
    }
    function resume() {
        setPlaying(true);
        player.play();
    }
    function stop() {
        setPlaying(false);
        player.pause();
    }
    /** Another sentence, or any other part of the recording. */
    function play(which: number | Span = index) {
        span.current =
            typeof which === 'number' ? spanOf(sentences, which) : which;
        seek(span.current.start);
        resume();
    }
    function toggle() {
        if (playing) return stop();
        const { start, end } = (span.current = spanOf(sentences, index));
        const at = place.current ?? start;
        if (at >= end || at <= start || player.currentTime >= player.duration)
            seek(start);
        resume();
    }
    async function retry() {
        renewed.current = Date.now();
        setBroken(false);
        try {
            await renew?.();
        } catch {
            setBroken(true);
        }
    }

    const follow = useEffectEvent((seconds: number) => {
        const { start, end } = (span.current ??= spanOf(sentences, index));
        if (seeking.current) {
            if (seconds < start - slack || seconds > end + slack) return;
            seeking.current = false;
        }
        place.current = seconds;
        if (playing && seconds >= end) stop();
    });
    const fail = useEffectEvent(() => {
        // A file that is really broken fails again right away.
        if (renew && Date.now() - renewed.current >= 60_000) void retry();
        else {
            setBroken(true);
            setPlaying(false);
        }
    });
    const begin = useEffectEvent(() => {
        pace(player, rate);
        seek(place.current ?? spanOf(sentences, index).start);
        if (playing) player.play();
    });
    useEffect(() => {
        const events = [
            player.addListener('timeUpdate', ({ currentTime }) =>
                follow(currentTime),
            ),
            player.addListener('statusChange', ({ status }) => {
                if (status === 'error') fail();
            }),
            player.addListener('playingChange', ({ isPlaying }) => {
                if (isPlaying) setPlaying(true);
                // Not the learner's doing while it only waits for the network.
                else if (player.status === 'readyToPlay') setPlaying(false);
            }),
            player.addListener('playToEnd', () => setPlaying(false)),
        ];
        begin();
        return () => events.forEach((event) => event.remove());
    }, [player]);

    return {
        player,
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
            pace(player, value);
        },
    };
}
export type SentencePlayer = ReturnType<typeof useSentencePlayer>;
