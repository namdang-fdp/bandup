import type { StreetMap } from '../../../street/chapter';
import { campGroups } from '../place/camp';
import { forest } from '../place/map';
import { LATE } from '../place/skies';

/** Where the rope of Mrs. Bay has just turned out to be too short. */
export const START = { x: 64, z: -42, face: Math.PI };
export const map: StreetMap = forest(
    campGroups({ bridge: 'none', alone: true }),
    START,
    { mood: LATE, middle: -38 },
);
