import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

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

/** When each person in the room was last seen typing. Only `room-live.tsx` writes it. */
export const useTyping = create<Record<string, number>>()(() => ({}));
