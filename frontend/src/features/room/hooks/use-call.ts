import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useRoomFeatures } from '@/lib/rooms/use-room-features';
import * as api from '../api/call';
import type { CallSource } from '../api/call';
import { DeviceError } from '../call/devices';
import { callSession } from '../call/session';
import { useCall } from '../stores/call';
import { roomKeys } from './keys';
import { useToast } from './use-toast';

export function useRoomCall(roomId: string) {
    const { calls } = useRoomFeatures();
    return useQuery({
        queryKey: roomKeys.call(roomId),
        queryFn: () => api.getCall(roomId),
        enabled: calls,
    });
}

/** Turns a device on or off and says what is in the way. */
export function useDeviceSwitch() {
    const toast = useToast();
    const explain = (source: CallSource) => (error: unknown) => {
        if (!(error instanceof DeviceError)) return toast.error(error);
        // Closing the browser's list of windows is an answer, not a problem.
        if (source === 'SCREEN' && error.problem === 'denied') return;
        toast.tell(`${error.problem}Device`);
    };
    return {
        toggle: (source: CallSource) => {
            const one = useCall.getState().own[source];
            // Turning on takes a moment. A second press must not undo it by accident.
            if (one && !one.media) return;
            const done = !one
                ? callSession.turnOn(source)
                : source === 'MIC'
                  ? callSession.mute(!one.muted)
                  : callSession.turnOff(source);
            void done.catch(explain(source));
        },
        change: (source: 'MIC' | 'CAMERA') =>
            void callSession.change(source).catch(explain(source)),
    };
}

/** The devices of one kind. Browsers name them only after one was opened. */
export function useDevices(kind: MediaDeviceKind) {
    const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
    const { own } = useCall();
    const opened = Boolean(own.MIC?.media ?? own.CAMERA?.media);
    useEffect(() => {
        const { mediaDevices } = navigator;
        if (!mediaDevices?.enumerateDevices) return;
        let gone = false;
        const read = () =>
            void mediaDevices.enumerateDevices().then((all) => {
                if (!gone)
                    setDevices(
                        all.filter((one) => one.kind === kind && one.label),
                    );
            });
        read();
        mediaDevices.addEventListener('devicechange', read);
        return () => {
            gone = true;
            mediaDevices.removeEventListener('devicechange', read);
        };
    }, [kind, opened]);
    return devices;
}

/** How loud the own microphone is, ten times a second. */
export function useOwnLevel(on: boolean) {
    const [level, setLevel] = useState(0);
    useEffect(() => {
        if (!on) return;
        const timer = setInterval(() => setLevel(callSession.ownLevel()), 100);
        return () => clearInterval(timer);
    }, [on]);
    return on ? level : 0;
}

/** What one may do about somebody else in the call. */
export function useCallAction(roomId: string) {
    const queries = useQueryClient();
    const toast = useToast();
    return useMutation({
        mutationFn: async (
            action:
                | { type: 'hide' | 'show' | 'block'; userId: string }
                | { type: 'silence'; userId: string; source: CallSource },
        ) => {
            const { userId } = action;
            switch (action.type) {
                case 'hide':
                    return api.hidePerson(roomId, userId);
                case 'show':
                    return api.showPerson(roomId, userId);
                case 'block':
                    return api.blockPerson(userId);
                case 'silence':
                    return api.silence(roomId, userId, action.source);
            }
        },
        onSuccess: (_, { type }) => {
            if (type === 'hide') toast.success('hidden');
            if (type === 'block') toast.success('blocked');
        },
        onError: toast.error,
        onSettled: () =>
            Promise.all([
                queries.invalidateQueries({ queryKey: roomKeys.room(roomId) }),
                queries.invalidateQueries({ queryKey: ['friends'] }),
            ]),
    });
}
