/** Puts the pieces of the forest together for a chapter. */
import { toPlace } from '@/features/town/kit/assemble';
import type { Group, StreetMap } from '../../../street/chapter';

type Start = { x: number; z: number; face: number };
export const forest = (
    groups: readonly Group[],
    { face, x, z }: Start,
    more: Partial<StreetMap> & Pick<StreetMap, 'middle' | 'mood'>,
): StreetMap => ({
    place: toPlace(
        groups.flatMap(({ list }) => list),
        { x, z, face, yaw: 0 },
    ),
    groups,
    rooms: [],
    roofs: [],
    toys: [],
    // The street draws water and the light in it, and wants one of each: far away, where nobody goes.
    puddles: [[-300, -300, 0.1]],
    sheets: [],
    crates: [],
    lamps: [{ x: -300, z: -300 }],
    shines: [],
    dry: true,
    ...more,
});
