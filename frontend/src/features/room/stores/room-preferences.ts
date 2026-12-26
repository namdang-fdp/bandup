import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Activity } from '../api/rooms';
import type { Noise } from '../live/ambience';
import { firstScene } from '../scene-collection';

export const drawings = ['dusk', 'night', 'rain', 'cafe', 'none'] as const;
export type Drawing = (typeof drawings)[number];
/** Drawn here, a picture of the collection by its file, or one of the learner's own by its id. */
export type Scene = Drawing | `photo:${string}` | `own:${string}`;

type RoomPreferences = {
    /** AUTO follows the page that is open, HIDDEN tells nobody anything. */
    activity: Activity | 'AUTO' | 'HIDDEN';
    scene: Scene;
    /** How much a picture is darkened so the clock can be read, from 0 to 1. */
    dim: number;
    /** From 0 to 1. */
    volumes: Record<Noise, number>;
    /** Links to music somewhere else. */
    music: string[];
    /** Whether a chime tells that a phase ended. */
    chime: boolean;
    set: (change: Partial<Omit<RoomPreferences, 'set'>>) => void;
};

/** How this learner likes to study. Nobody else in the room hears or sees it. */
export const useRoomPreferences = create<RoomPreferences>()(
    persist(
        (set) => ({
            activity: 'AUTO',
            scene: firstScene,
            dim: 0.35,
            volumes: { rain: 0, cafe: 0, white: 0 },
            music: [],
            chime: true,
            set,
        }),
        { name: 'bandup.study-room', skipHydration: true },
    ),
);
