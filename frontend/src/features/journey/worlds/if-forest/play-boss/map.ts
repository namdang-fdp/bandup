import type { StreetMap } from '../../../street/chapter';
import { topGroups } from '../place/hill';
import { forest } from '../place/map';
import { SUNSET } from '../place/skies';

/** In front of the tree. */
export const START = { x: 59, z: -153, face: Math.PI };
export const map: StreetMap = forest(topGroups, START, {
    mood: SUNSET,
    middle: -154,
});
