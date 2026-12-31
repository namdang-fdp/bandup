import { useVideoPlayer, type VideoPlayer } from 'expo-video';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

export const rates = [0.75, 1, 1.25];
/** Kept for the next recording. */
let lastRate = 1;
/** How far each recording was heard, for coming back to its part. */
const places = new Map<string, number>();

const jump = (player: VideoPlayer, seconds: number) => {
    player.currentTime = seconds;
};
const pace = (player: VideoPlayer, rate: number) => {
    player.playbackRate = rate;
};

/** Plays the recording of a part. It goes on where it was, also after its link was renewed. */
export function useAudio(
    id: string,
    url: string,
    renew: () => Promise<unknown>,
) {
    // Another link gives another player.
    const player = useVideoPlayer(url, (player) => {
        player.timeUpdateEventInterval = 0.5;
        player.audioMixingMode = 'doNotMix';
    });
    const [playing, setPlaying] = useState(false);
    const [broken, setBroken] = useState(false);
    const [rate, setRate] = useState(lastRate);
    const [time, setTime] = useState(places.get(id) ?? 0);
    const [length, setLength] = useState(0);
    const renewed = useRef(0);

    function seek(seconds: number) {
        const to = Math.max(0, seconds);
        places.set(id, to);
        setTime(to);
        jump(player, to);
    }
    function toggle() {
        if (playing) {
            setPlaying(false);
            return player.pause();
        }
        if (length && time >= length - 0.5) seek(0);
        setPlaying(true);
        player.play();
    }
    async function retry() {
        renewed.current = Date.now();
        setBroken(false);
        try {
            await renew();
        } catch {
            setBroken(true);
        }
    }

    const follow = useEffectEvent((seconds: number) => {
        // A new player tells of the start before it has arrived at the place it was sent to.
        if (!playing) return;
        places.set(id, seconds);
        setTime(seconds);
    });
    const fail = useEffectEvent(() => {
        // Links stop working after an hour. A file that is really broken fails again right away.
        if (Date.now() - renewed.current >= 60_000) void retry();
        else {
            setBroken(true);
            setPlaying(false);
        }
    });
    const begin = useEffectEvent(() => {
        pace(player, rate);
        const place = places.get(id);
        if (place) jump(player, place);
        if (playing) player.play();
    });
    useEffect(() => {
        const events = [
            player.addListener('timeUpdate', ({ currentTime }) =>
                follow(currentTime),
            ),
            player.addListener('sourceLoad', ({ duration }) =>
                setLength(duration),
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
        playing,
        broken,
        retry,
        toggle,
        time,
        length,
        back: () => seek(time - 5),
        rate,
        changeRate(value: number) {
            lastRate = value;
            setRate(value);
            pace(player, value);
        },
    };
}
