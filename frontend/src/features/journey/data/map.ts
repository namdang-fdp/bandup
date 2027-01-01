/** The map: where each place lies on the island, and which page it opens. */
import type { PlaceId } from '../logic/places';
import { chapters } from '../street/chapters';

/**
 * The pages that exist. Chapters come from `street/chapters.ts`; until one is there, its place is
 * drawn locked and the places after it do not wait for it.
 */
export const ROUTES: Partial<Record<PlaceId, string>> = {
    'lesson-1': '/journey/detective-town/lesson/1',
    'lesson-2': '/journey/detective-town/lesson/2',
    'lesson-3': '/journey/detective-town/lesson/3',
    'lesson-4': '/journey/detective-town/lesson/4',
    ...Object.fromEntries(
        Object.keys(chapters).map((key) => [
            key === 'boss' ? key : `play-${key}`,
            `/journey/detective-town/play/${key}`,
        ]),
    ),
};

/** In pixels of the island picture, 1600 by 900. */
export const SPOTS: Record<PlaceId, [number, number]> = {
    'play-1': [163, 688],
    'lesson-1': [301, 611],
    'play-2': [451, 554],
    'lesson-2': [622, 561],
    'play-3': [786, 629],
    'lesson-3': [957, 646],
    'play-4': [1157, 611],
    'lesson-4': [1061, 478],
    boss: [1403, 437],
};

export type Kind = 'play' | 'lesson' | 'boss';
export const kindOf = (id: PlaceId) => id.split('-')[0] as Kind;
