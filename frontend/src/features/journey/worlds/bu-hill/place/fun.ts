/** Things that answer when you touch them, and mean nothing. The toys of the street stand on flat ground only. */
import type { Point, Target } from '../../../street/chapter';
import { inRoom, TERRACES } from './spots';

export const FUN = [
    { id: 'chime', noise: 'chime', ...inRoom(7, 0.45, 0.35, 1.5) },
    { id: 'well', noise: 'echo', x: -7.1, z: 3.7, y: TERRACES[1].h + 0.8 },
    { id: 'tap', noise: 'water', x: -13.9, z: 0.8, y: TERRACES[1].h + 0.7 },
    { id: 'bike', noise: 'bell', x: 3.6, z: -1.45, y: TERRACES[3].h + 0.9 },
    { id: 'muc', noise: 'rustle', x: 5.6, z: 1.9, y: TERRACES[3].h },
] as const satisfies readonly (Point & { id: string; noise: string })[];
export type FunId = (typeof FUN)[number]['id'];

export const funTargets = (without: readonly FunId[] = []): Target[] =>
    FUN.filter(({ id }) => !without.includes(id)).map(({ id, x, y, z }) => ({
        kind: 'fun',
        id,
        x,
        y,
        z,
        over: 0.35,
        word: 'touch',
    }));
export const funOf = (id: string) => FUN.find((each) => each.id === id)!;
