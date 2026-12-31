import { createControls } from '@/features/town/engine/controls';
import { createInk } from '@/features/town/engine/ink';
import { createMaterials } from '@/features/town/engine/materials';
import { MeshBasicMaterial, MeshToonMaterial } from 'three';
import type { Who } from '../../data/types';
import { createQuality } from '@/features/town/engine/quality';
import type { Spot } from '../data/map';
import { load } from '../logic/mission';
import { createCamera, VIEW } from './camera';
import { createRun, type Event } from './run';

type Mood = 'surprised' | 'thinks';
type Project = (spot: Spot & { y: number }) => { x: number; y: number };

/** Everything with state for one visit. `dispose` leaves it usable: React runs effects twice in development. */
export function createStreet(calm: boolean) {
    const listeners = new Set<(event: Event) => void>();
    const emit = (event: Event) => listeners.forEach((hear) => hear(event));
    const town = createMaterials();
    /** A little light of their own, so they never get lost in the dark. */
    const own = (emissiveIntensity: number) =>
        new MeshToonMaterial({
            vertexColors: true,
            gradientMap: town.ramp,
            emissive: '#ffe9f4',
            emissiveIntensity,
        });
    const materials = {
        ...town,
        fur: own(0.36),
        cloth: own(0.14),
        /** Paint that the night does not touch. */
        bright: new MeshBasicMaterial({ vertexColors: true }),
    };
    const ink = createInk();
    let paused = false;
    let scene: 'play' | 'end' = 'play';
    let ride: number | undefined;
    let project: Project | undefined;
    let feeling: { mood: Mood; until: number } | undefined;
    let speaker: { who: Who; until: number } | undefined;
    const touched = new Map<string, number>();
    const run = createRun(load(), emit);
    return {
        calm,
        materials,
        ink,
        quality: createQuality(),
        camera: createCamera(calm),
        controls: createControls(0, VIEW),
        run,
        /** Stops the clock, not the picture. */
        get paused() {
            return paused;
        },
        pause(value: boolean) {
            paused = value;
        },
        /** Your keys do nothing during the end. */
        get scene() {
            return scene;
        },
        end() {
            scene = 'end';
        },
        /** What Bu's face and paws do. */
        mood: (): Mood | undefined =>
            feeling && run.clock < feeling.until ? feeling.mood : undefined,
        feel(mood: Mood, seconds: number) {
            feeling = { mood, until: run.clock + seconds };
        },
        /** Somebody starts to speak, for about as long as that takes. */
        speak(who: Who, seconds: number) {
            speaker = { who, until: run.clock + seconds };
        },
        speaks: (who: Who) => speaker?.who === who && run.clock < speaker.until,
        /** Seconds on the clock when Nam rode off. */
        get ride() {
            return ride;
        },
        rideOff() {
            ride = run.clock;
        },
        /** Seconds since a toy was touched. */
        since: (id: string) => run.clock - (touched.get(id) ?? -Infinity),
        touch(id: string) {
            touched.set(id, run.clock);
        },
        /** Where something is in the picture, in pixels. The scene sets it every frame. */
        project: (spot: Spot & { y: number }) => project?.(spot),
        setProject(value: Project) {
            project = value;
        },
        listen(hear: (event: Event) => void) {
            listeners.add(hear);
            return () => void listeners.delete(hear);
        },
        dispose() {
            town.dispose();
            materials.fur.dispose();
            materials.cloth.dispose();
            materials.bright.dispose();
            ink.dispose();
        },
    };
}

export type StreetState = ReturnType<typeof createStreet>;
