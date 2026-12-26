import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CallSource } from '../api/call';
import type { Shown } from '../call/wanted';
import type { Weakness } from '../call/network';

/** Why this page is no longer in the call. */
export type CallEnd =
    'MOVED' | 'REMOVED' | 'LOCKED' | 'PAUSED' | 'FAILED' | 'FULL';

export type Own = {
    /** Null until the browser gave it. */
    media: MediaStreamTrack | null;
    trackId: string | null;
    muted: boolean;
};

type CallState = {
    status: 'out' | 'entering' | 'in' | 'reconnecting';
    roomId: string | null;
    seatId: string | null;
    ended: CallEnd | null;
    /** What this page sends. */
    own: Partial<Record<CallSource, Own>>;
    /** What it gets, by track. */
    media: Record<string, MediaStreamTrack>;
    /** Tracks one can hear right now, the own ones too. */
    speaking: string[];
    weakness: Weakness;
    /** Pictures stand still, and the line may heal by itself. */
    stalled: boolean;
    shown: Shown;
};

export const outside: CallState = {
    status: 'out',
    roomId: null,
    seatId: null,
    ended: null,
    own: {},
    media: {},
    speaking: [],
    weakness: 0,
    stalled: false,
    shown: {},
};

/** The call this tab is in. Only `call/session.ts` writes it, and tiles say how wide they are. */
export const useCall = create<CallState>()(() => outside);

type CallPreferences = {
    mic: string | null;
    camera: string | null;
    speaker: string | null;
    audioOnly: boolean;
    set: (change: Partial<Omit<CallPreferences, 'set'>>) => void;
};

/** Which devices this browser uses. Never leaves it. */
export const useCallPreferences = create<CallPreferences>()(
    persist(
        (set) => ({
            mic: null,
            camera: null,
            speaker: null,
            audioOnly: false,
            set,
        }),
        { name: 'bandup.call-preferences', skipHydration: true },
    ),
);
