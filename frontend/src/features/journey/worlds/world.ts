/** What a world of the roadmap says about itself. The README in this folder tells how to add one. */
import type { Lesson } from '../data/lesson';
import type { Text } from '../data/types';
import type { PlaceId } from '../logic/places';
import type { Chapter } from '../street/chapter';
import type { Question } from '../street/logic/sentence';

/** In pixels of the island picture, 1600 by 900. */
type Spot = [x: number, y: number];

export type Entry = {
    /** In the browser tab. */
    title: Text;
    /** Three.js and the chapter come only when somebody plays. */
    load: () => Promise<{ chapter: Chapter }>;
};

export type World = {
    /** The end of its address, its folder in `public/journey`, and the name of its saved games. */
    id: string;
    title: Text;
    /** Why you are here: over the goal, in a chapter without a question of its own. */
    quest: Text;
    island: {
        /** Without the ending. There is a small one too, with `-s`. */
        picture: string;
        /** Where each place lies. */
        spots: Record<PlaceId, Spot>;
        /** Windows that light up one after the other as places are done. */
        houses?: readonly Spot[];
        /** Lights that flicker. */
        lamps?: readonly Spot[];
        /** Eyes that blink now and then. */
        eyes?: readonly Spot[];
    };
    titles: Record<PlaceId, Text>;
    /** By the end of the address: `/journey/<id>/play/<key>`. What is not here yet is drawn locked. */
    chapters: Partial<Record<string, Entry>>;
    /** By the end of the address: `/journey/<id>/lesson/<key>`. */
    lessons: Partial<Record<string, () => Promise<{ lesson: Lesson }>>>;
    /** The piece of the train ticket you take home from the boss. */
    ticket?: string;
    /** Bu wears the detective hat on the map after the boss. */
    hat?: boolean;
    /** What is said aloud, for `scripts/journey-voices.ts`. Lessons are found without it. */
    spoken?: () => Promise<{
        /** Anything that holds lines, at any depth. */
        lines: readonly unknown[];
        /** Sentences that Bu says once they are put together. */
        built: readonly Question[];
    }>;
};

export const addressOf = ({ id }: World) => `/journey/${id}`;

/** The pages that exist. */
export const routesOf = (world: World): Partial<Record<PlaceId, string>> => ({
    ...Object.fromEntries(
        Object.keys(world.lessons).map((key) => [
            `lesson-${key}`,
            `${addressOf(world)}/lesson/${key}`,
        ]),
    ),
    ...Object.fromEntries(
        Object.keys(world.chapters).map((key) => [
            key === 'boss' ? key : `play-${key}`,
            `${addressOf(world)}/play/${key}`,
        ]),
    ),
});
