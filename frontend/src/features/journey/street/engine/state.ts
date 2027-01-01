import { createControls } from '@/features/town/engine/controls';
import { createInk } from '@/features/town/engine/ink';
import { createMaterials } from '@/features/town/engine/materials';
import { MeshBasicMaterial, MeshToonMaterial } from 'three';
import type { Who } from '../../data/types';
import { createQuality } from '@/features/town/engine/quality';
import type { AnyEvent, Chapter, Point, Room, Run } from '../chapter';
import { createCamera } from './camera';
import { VIEW } from './view';

/** The camera flies in, you play, or the chapter is over: then your keys do nothing. */
export type Scene = 'intro' | 'play' | 'end';
type Mood = 'surprised' | 'thinks';
/** `seen` is false while nobody can see them. */
export type Head = Point & { seen: boolean };
/** `metre` is how many pixels a metre has there; nothing for what is behind the camera. */
type Project = (
    spot: Point,
) => { x: number; y: number; metre: number } | undefined;

/** Everything with state for one visit. `dispose` leaves it usable: React runs effects twice in development. */
export function createStreet<R extends Run>(
    chapter: Chapter<R>,
    calm: boolean,
) {
    const listeners = new Set<(event: AnyEvent) => void>();
    const emit = (event: AnyEvent) => listeners.forEach((hear) => hear(event));
    const leavers = new Set<() => void>();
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
    // A steadier hand than in the alley: there are small things to look at here.
    const ink = createInk({ shaky: 1.2, weight: 0.85 });
    let paused = false;
    let scene: Scene = 'play';
    let project: Project | undefined;
    let room: Room | undefined;
    let feeling: { mood: Mood; until: number } | undefined;
    let speaker: { who: Who; until: number } | undefined;
    const touched = new Map<string, number>();
    const heads = new Map<Who, Head>();
    const run = chapter.start(emit);
    const { walk } = run;
    return {
        map: chapter.map,
        Held: chapter.Held,
        calm,
        materials,
        ink,
        quality: createQuality(),
        camera: createCamera(calm, chapter.map.intro),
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
        /** It was not the end after all: your keys work again. */
        goOn() {
            if (scene === 'end') scene = 'play';
        },
        /** Bu looks down the street, and you see what Bu sees. */
        intro() {
            scene = 'intro';
            walk.you.face = chapter.map.intro!.face;
        },
        play() {
            if (scene !== 'intro') return;
            scene = 'play';
            emit({ type: 'landed' });
        },
        /** What Bu's face and paws do. */
        mood: (): Mood | undefined =>
            feeling && walk.clock < feeling.until ? feeling.mood : undefined,
        feel(mood: Mood, seconds: number) {
            feeling = { mood, until: walk.clock + seconds };
        },
        /** Somebody starts to speak, for about as long as that takes. */
        speak(who: Who, seconds: number) {
            speaker = { who, until: walk.clock + seconds };
        },
        speaks: (who: Who) =>
            speaker?.who === who && walk.clock < speaker.until,
        /** Seconds since something was touched. */
        since: (id: string) => walk.clock - (touched.get(id) ?? -Infinity),
        touch(id: string) {
            touched.set(id, walk.clock);
        },
        /** Whoever walks tells this in every frame: the middle of the head. Bubbles need it. */
        setHead(who: Who, head: Head) {
            heads.set(who, head);
        },
        heads,
        /** The room you look into from above. */
        get room() {
            return room;
        },
        openRoom(value?: Room) {
            room = value;
        },
        /** Where something is in the picture, in pixels. The scene sets it every frame. */
        project: (spot: Point) => project?.(spot),
        setProject(value: Project) {
            project = value;
        },
        listen(hear: (event: AnyEvent) => void) {
            listeners.add(hear);
            return () => void listeners.delete(hear);
        },
        /** Something of the chapter that the graphics card must forget in the end. */
        onDispose(leave: () => void) {
            leavers.add(leave);
        },
        dispose() {
            town.dispose();
            materials.fur.dispose();
            materials.cloth.dispose();
            materials.bright.dispose();
            ink.dispose();
            leavers.forEach((leave) => leave());
        },
    };
}

export type StreetState<R extends Run = Run> = ReturnType<
    typeof createStreet<R>
>;
