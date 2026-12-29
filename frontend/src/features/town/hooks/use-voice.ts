import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useState } from 'react';
import { useStore } from 'zustand';
import { DeviceError } from '@/features/room/call/devices';
import { roomKeys } from '@/features/room/hooks/keys';
import { useRoomCall } from '@/features/room/hooks/use-call';
import { useToast } from '@/features/room/hooks/use-toast';
import { useCallPreferences } from '@/features/room/stores/call';
import { live } from '@/lib/live/live';
import type { TownState } from '../engine/town';
import { isTyping } from '../engine/typing';
import type { Crowd } from '../live/crowd';
import { createVoice, type VoiceControl } from '../live/voice';

/** Talking to and hearing the people around you, for as long as this is on the page. */
export function useVoice(
    alleyId: string,
    town: TownState,
    crowd: Crowd,
    muted: boolean,
) {
    const queries = useQueryClient();
    const toast = useToast();
    const explain = useEffectEvent((error: unknown) =>
        error instanceof DeviceError
            ? toast.tell(`${error.problem}Device`)
            : toast.error(error),
    );
    const [control, setControl] = useState<VoiceControl>();
    const { data: call } = useRoomCall(alleyId);

    useEffect(() => {
        void useCallPreferences.persist.rehydrate();
        const voice = createVoice(town, crowd, (error) => explain(error));
        const { session, talk } = voice;
        const stop = voice.start(alleyId);
        const refresh = () =>
            void queries.invalidateQueries({
                queryKey: roomKeys.call(alleyId),
            });
        const deaf = live.listen(({ type, topic, part, data }) => {
            if (type === 'beat') void session.beat();
            if (type === 'call-ended') {
                const { seatId, reason } = data as Record<string, string>;
                session.ended(seatId, reason);
            }
            if (type === 'alley-locked' && (data as { locked: boolean }).locked)
                void session.turnOff('MIC');
            if (topic !== `alley:${alleyId}`) return;
            if (type === 'joined' || (type === 'changed' && part === 'CALL'))
                refresh();
        });
        const listening = new AbortController();
        const { signal } = listening;
        const down = (event: KeyboardEvent) => {
            voice.resume();
            if (event.code !== 'KeyV' || event.repeat || isTyping(event))
                return;
            if (event.ctrlKey || event.altKey || event.metaKey) return;
            talk.press(event.timeStamp);
        };
        window.addEventListener('keydown', down, { signal });
        window.addEventListener(
            'keyup',
            ({ code }) => {
                if (code === 'KeyV') talk.release();
            },
            { signal },
        );
        window.addEventListener('blur', talk.release, { signal });
        window.addEventListener('pointerdown', voice.resume, { signal });
        // eslint-disable-next-line react-hooks/set-state-in-effect -- it holds a microphone, so it lives as long as the effect
        setControl(voice);
        return () => {
            listening.abort();
            deaf();
            stop();
            setControl(undefined);
        };
    }, [alleyId, town, crowd, queries]);

    useEffect(() => control?.update(call), [control, call]);
    useEffect(() => control?.mute(muted), [control, muted]);
    return control;
}

export const useSpeaking = (control: VoiceControl) =>
    useStore(control.voice, ({ speaking }) => speaking);
