import { useEffect, useRef } from 'react';
import { callSession } from '../call/session';
import { useRoomCall } from '../hooks/use-call';
import { useRoomTimer } from '../hooks/use-timer';
import { useCall, useCallPreferences } from '../stores/call';
import { useRoomSession } from '../stores/room-session';

/** How long the call waits for the next engine. */
const handover = 5_000;
let parting: ReturnType<typeof setTimeout> | undefined;

/** Keeps the call going on every page: it tells the session what changed and plays the voices. */
export function CallEngine({ roomId }: { roomId: string }) {
    const { data: call } = useRoomCall(roomId);
    const { data: timer } = useRoomTimer(roomId);
    const focusing = timer?.status === 'RUNNING' && timer.phase === 'FOCUS';
    const media = useCall((state) => state.media);
    const voices = Object.entries(media).filter(
        ([, { kind }]) => kind === 'audio',
    );

    useEffect(() => callSession.update(call), [call]);
    useEffect(() => callSession.calm(focusing), [focusing]);
    useEffect(() => {
        clearTimeout(parting);
        const arrange = () => callSession.arrange();
        let soon: ReturnType<typeof setTimeout>;
        // Tiles measure themselves one by one, and a learner may only scroll past.
        const stop = useCall.subscribe(({ shown }, before) => {
            if (shown === before.shown) return;
            clearTimeout(soon);
            soon = setTimeout(arrange, 300);
        });
        const stopPreferences = useCallPreferences.subscribe(arrange);
        document.addEventListener('visibilitychange', arrange);
        return () => {
            clearTimeout(soon);
            stop();
            stopPreferences();
            document.removeEventListener('visibilitychange', arrange);
            clearTimeout(parting);
            // On the way to the blog and back one layout takes this down and the other puts it up
            // again. Whoever left the room is out at once.
            if (useRoomSession.getState().roomId === roomId)
                parting = setTimeout(() => callSession.leave(), handover);
            else callSession.leave();
        };
    }, [roomId]);

    return voices.map(([trackId, voice]) => (
        <Voice key={trackId} media={voice} />
    ));
}

function Voice({ media }: { media: MediaStreamTrack }) {
    const audio = useRef<HTMLAudioElement>(null);
    const speaker = useCallPreferences((preferences) => preferences.speaker);
    useEffect(() => {
        const player = audio.current!;
        player.srcObject = new MediaStream([media]);
        const play = () => player.play().catch(() => {});
        void play();
        // A browser that wants a click first gets the next one.
        const again = () => {
            if (player.paused) void play();
        };
        window.addEventListener('pointerdown', again);
        return () => {
            window.removeEventListener('pointerdown', again);
            player.srcObject = null;
        };
    }, [media]);
    useEffect(() => {
        if (speaker && audio.current && 'setSinkId' in audio.current)
            // The headset may be unplugged. The default one is still there.
            void audio.current.setSinkId(speaker).catch(() => {});
    }, [speaker]);
    return <audio ref={audio} autoPlay />;
}
