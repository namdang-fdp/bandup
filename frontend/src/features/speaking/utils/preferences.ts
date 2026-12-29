import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { RoomCode } from './rooms';

type Preferences = {
    captions: boolean;
    /** Null until somebody was chosen, BU for no face. */
    examinerId: string | null;
    /** Null for the voice that belongs to the examiner. */
    voice: string | null;
    room: RoomCode;
    /** The microphone. Null for the one of the system. */
    micId: string | null;
    /** How close the examiner sits. */
    close: boolean;
    /** The browser may tell when it is the learner's turn in the queue. */
    alerts: boolean;
};

/** The last choices, on this computer. */
export const usePreferences = create<
    Preferences & { prefer: (changes: Partial<Preferences>) => void }
>()(
    persist(
        (set) => ({
            captions: true,
            examinerId: null,
            voice: null,
            room: 'EXAM',
            micId: null,
            close: false,
            alerts: false,
            prefer: (changes) => set(changes),
        }),
        { name: 'bandup.speaking' },
    ),
);
