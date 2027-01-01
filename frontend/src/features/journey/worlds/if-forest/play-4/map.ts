import type { StreetMap } from '../../../street/chapter';
import { hillGroups } from '../place/hill';
import { forest } from '../place/map';
import { LATE } from '../place/skies';

/** You have just come over the bridge. */
export const START = { x: 64.5, z: -60, face: Math.PI };
/** The way is longer than the shadows reach, so the light goes along: the run moves it. */
export const light = { z: -65 };
export const map: StreetMap = {
    ...forest(hillGroups, START, { mood: LATE, middle: light.z }),
    get middle() {
        return light.z;
    },
};
