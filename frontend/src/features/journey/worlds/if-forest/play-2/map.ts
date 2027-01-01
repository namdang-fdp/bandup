import type { StreetMap } from '../../../street/chapter';
import { gardenGroups } from '../place/garden';
import { forest } from '../place/map';
import { AFTERNOON } from '../place/skies';

export const START = { x: 24, z: -18, face: Math.PI };
export const map: StreetMap = forest(gardenGroups, START, {
    mood: AFTERNOON,
    middle: -34,
    intro: {
        from: { x: 27, y: 10, z: -24 },
        at: { x: 24, y: 0, z: -37 },
        face: Math.PI,
    },
});
