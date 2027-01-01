/** The lamps that look for you behind the stage: where they go, and where they cannot find you. */
import type { Box } from '@/features/town/engine/walk';
import { away, within, type Area, type Spot } from '../../logic/spot';
import type { HideId } from '../data/talk';

/** How wide a lamp shines, in metres. */
export const LIGHT = 1.45;
export const TIMES = {
    /** Seconds you stay hidden before he hears something. */
    still: 0.9,
    /** From his words to the lamp: long enough to run to the other side. */
    warn: 2.6,
    /** How long the lamp stays there. */
    looks: 2.1,
    /** Until he says the next thing. */
    rest: 2.2,
};

export type Hide = { id: HideId; box: Box; area: Area };
/** One or two things to hide behind, side by side. */
export type Row = readonly Hide[];

/** A lamp goes round and round over the open floor behind a row. */
export const sweep = ({ x, z }: Spot, time: number): Spot => ({
    x: x + Math.sin(time * 1.15) * 1.25,
    z: z + Math.sin(time * 0.72 + 0.6) * 2.5,
});

/** Both of them stand in the way out of a row: nobody gets past. */
export const guard = ({ x, z }: Spot, time: number, i: number): Spot => ({
    x: x + Math.sin(time * 1.6 + i) * 0.5,
    z: z + (i ? 1 : -1) * (1.75 + Math.sin(time * 1.1) * 0.35),
});

/** What he is doing about the row you are hidden in. */
export type Search = {
    row: number;
    phase: 'still' | 'warn' | 'looks' | 'rest';
    left: number;
    /** Where the lamp goes, and how often he has looked here. */
    at: number;
    turns: number;
};
export const quiet = (row: number): Search => ({
    row,
    phase: 'still',
    left: TIMES.still,
    at: 0,
    turns: 0,
});

/**
 * One moment of it while you are in a row of two. The first time he names your place, then the
 * other one: whoever only runs at every word is caught, and whoever never listens too.
 */
export function search(
    now: Search,
    yours: number | undefined,
    dt: number,
    random: () => number,
): { search: Search; event?: 'warn' | 'looks' | 'over' } {
    if (now.phase === 'still' && yours === undefined)
        return { search: { ...now, left: TIMES.still } };
    const left = now.left - dt;
    if (left > 0) return { search: { ...now, left } };
    if (now.phase === 'still' || now.phase === 'rest') {
        if (yours === undefined) return { search: quiet(now.row) };
        const same = now.turns < 2 ? now.turns === 0 : random() < 0.5;
        return {
            search: {
                ...now,
                phase: 'warn',
                left: TIMES.warn,
                at: same ? yours : 1 - yours,
                turns: now.turns + 1,
            },
            event: 'warn',
        };
    }
    if (now.phase === 'warn')
        return {
            search: { ...now, phase: 'looks', left: TIMES.looks },
            event: 'looks',
        };
    return {
        search: { ...now, phase: 'rest', left: TIMES.rest },
        event: 'over',
    };
}

/** Which place of a row you are behind. */
export function hiddenIn(row: Row, you: Spot): number | undefined {
    const at = row.findIndex(({ area }) => within(area, you));
    return at < 0 ? undefined : at;
}
/** A lamp is on you, and nothing stands between. */
export const isLit = (you: Spot, lamp: Spot, hidden: boolean) =>
    !hidden && away(you, lamp) < LIGHT;
