import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Activity } from '../api/rooms';
import type { Noise } from '../live/ambience';

export const scenes = ['none', 'rain', 'cafe', 'night', 'dawn'] as const;
export type Scene = (typeof scenes)[number];

type RoomPreferences = {
    /** AUTO follows the page that is open, HIDDEN tells nobody anything. */
    activity: Activity | 'AUTO' | 'HIDDEN';
    scene: Scene;
    /** From 0 to 1. */
    volumes: Record<Noise, number>;
    /** Whether a chime tells that a phase ended. */
    chime: boolean;
    set: (change: Partial<Omit<RoomPreferences, 'set'>>) => void;
};

/** How this learner likes to study. Nobody else in the room hears or sees it. */
export const useRoomPreferences = create<RoomPreferences>()(
    persist(
        (set) => ({
            activity: 'AUTO',
            scene: 'none',
            volumes: { rain: 0, cafe: 0, white: 0 },
            chime: true,
            set,
        }),
        { name: 'bandup.room-preferences', skipHydration: true },
    ),
);
