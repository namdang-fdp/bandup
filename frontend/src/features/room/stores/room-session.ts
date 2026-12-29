import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { LiveState } from '@/lib/live/live-socket';

type RoomSession = {
    /** The room this tab is in, also while the learner is on another page. */
    roomId: string | null;
    /** The own clock runs without a room. */
    alone: boolean;
    enter: (roomId: string) => void;
    leave: () => void;
    setAlone: (alone: boolean) => void;
};

/** Kept for the tab, so a reload does not take anybody out of the room. */
export const useRoomSession = create<RoomSession>()(
    persist(
        (set) => ({
            roomId: null,
            alone: false,
            enter: (roomId) => set({ roomId }),
            leave: () => set({ roomId: null }),
            setAlone: (alone) => set({ alone }),
        }),
        {
            name: 'bandup.room-session',
            storage: createJSONStorage(() => sessionStorage),
            skipHydration: true,
        },
    ),
);

type Live = {
    state: LiveState;
    /** Milliseconds the server's clock is ahead of this one. */
    offset: number;
    /** When each person was last seen typing. */
    typing: Record<string, number>;
    send: (frame: Record<string, unknown>) => void;
    /** Takes the connection back from the page that got it. */
    reconnect: () => void;
};

/** What the connection knows. Only `room-live.tsx` writes it. */
export const useLive = create<Live>()(() => ({
    state: 'connecting',
    offset: 0,
    typing: {},
    send: () => {},
    reconnect: () => {},
}));
