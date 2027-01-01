/** Listening behind somebody's back: what the caller does next, what he notices and what you hear. */
import type { Box } from '@/features/town/engine/walk';
import { inSight } from '../../logic/sight';
import { away, type Spot } from '../../logic/spot';
import { CALL, PARTS } from '../data/case';
import { wordsOf } from './case';

/** Every time of the call, in seconds, in one place to tune them. */
export const TIMES = {
    /** Between two lines, and for a whole line: a little more for a long one. */
    breath: 0.55,
    line: [0.9, 0.055],
    /** He stops and listens: time to hide. */
    stir: 0.95,
    look: 1.7,
    /** In the later parts he looks twice. */
    twice: 0.7,
    /** You are in his sight for so long before he knows. */
    seen: 0.25,
    /** From his question until Bu answers by itself, and until he turns away again. */
    asks: 2.4,
    eased: 1.5,
    /** How long thunder covers your steps, and how long it is quiet after it. */
    thunder: 2,
    quiet: [4.5, 7.5],
} as const;
/** You hear the words this near, in metres. A ring on the ground shows it. */
export const HEAR = 3.7;
/** Your steps are heard this near when you run, and in water. */
const STEPS = { run: 5.5, water: 7.5 };
/** What he sees when he looks back, and while he looks ahead. */
const BACK = { near: 1.2, wide: Math.cos(1.25), far: 10 };
const AHEAD = { near: 1.1, wide: Math.cos(0.95), far: 6 };
/** Nobody hides while they move faster than this, in metres a second. */
const CALM = 1;

export type Phase =
    /** To the place of this part. */
    | 'walk'
    | 'talk'
    | 'breath'
    | 'stir'
    | 'look'
    | 'asks'
    | 'eased'
    /** Through the back door. */
    | 'gone';
export type Caller = {
    phase: Phase;
    left: number;
    /** Which of the two lines of this part, and how much of it is said, in seconds. */
    line: 0 | 1;
    said: number;
    /** He looks once more. */
    again: boolean;
    /** He came because he looked, not because he heard something: then he goes on with the next line. */
    routine: boolean;
};
export const arrives = (): Caller => ({
    phase: 'walk',
    left: 0,
    line: 0,
    said: 0,
    again: false,
    routine: false,
});

export const lengthOf = (line: number) =>
    TIMES.line[0] + CALL[line].en.length * TIMES.line[1];
/** How many words of a line are out after so many seconds. */
export const wordsSaid = (line: number, said: number) =>
    Math.min(
        wordsOf(line).length,
        Math.floor((said / (lengthOf(line) - 0.3)) * wordsOf(line).length),
    );

/** Something solid stands between two spots. */
export function covered(a: Spot, b: Spot, hides: readonly Box[]) {
    return hides.some(([x0, x1, z0, z1]) => {
        let [enter, leave] = [0, 1];
        for (const [p, q, low, high] of [
            [a.x, b.x, x0, x1],
            [a.z, b.z, z0, z1],
        ]) {
            const by = q - p || 1e-9;
            const [u, v] = [(low - p) / by, (high - p) / by];
            enter = Math.max(enter, Math.min(u, v));
            leave = Math.min(leave, Math.max(u, v));
        }
        return enter < leave;
    });
}

type Person = Spot & { face: number };
type You = Spot & { speed: number };
export function sees(
    phase: Phase,
    caller: Person,
    you: You,
    hides: readonly Box[],
): boolean {
    if (phase === 'stir' || phase === 'asks' || phase === 'eased') return false;
    if (phase === 'gone') return false;
    const { far, ...eyes } = phase === 'look' ? BACK : AHEAD;
    if (away(caller, you) > far || !inSight(caller, you, eyes)) return false;
    return (
        !covered(caller, you, hides) || (phase === 'look' && you.speed > CALM)
    );
}
/** Whether he hears you. Thunder covers everything. */
export const hearsYou = (
    caller: Spot,
    you: Spot,
    step: { run: boolean; wet: boolean },
    thunder: boolean,
) => {
    if (thunder) return false;
    const far = away(caller, you);
    return (step.wet && far < STEPS.water) || (step.run && far < STEPS.run);
};

/** He has heard something, and turns round in a moment. */
export const startle = (now: Caller): Caller =>
    now.phase === 'talk' || now.phase === 'breath' || now.phase === 'walk'
        ? { ...now, phase: 'stir', left: TIMES.stir, routine: false }
        : now;

/** What he does next. `there` says that he is at the place of this part. */
export function tick(
    now: Caller,
    part: number,
    there: boolean,
    dt: number,
): { caller: Caller; event?: 'stir' | 'look' | 'line' | 'part' } {
    const { phase } = now;
    const goesOn = (line: 0 | 1): Caller => ({
        ...now,
        phase: 'breath',
        left: TIMES.breath,
        line,
        said: 0,
    });
    if (phase === 'gone') return { caller: now };
    if (phase === 'walk') {
        if (!there) return { caller: now };
        // The first time you have no place to hide yet.
        if (part === 0) return { caller: goesOn(now.line) };
        return {
            caller: {
                ...now,
                phase: 'stir',
                left: TIMES.stir,
                again: false,
                routine: false,
            },
            event: 'stir',
        };
    }
    /** Back to the line, or first to his place if he stopped on the way. */
    const resumes = (): Caller =>
        there ? goesOn(now.line) : { ...now, phase: 'walk', left: 0 };
    if (phase === 'talk') {
        const said = now.said + dt;
        if (said < lengthOf(PARTS[part][now.line]))
            return { caller: { ...now, said } };
        return {
            caller: {
                ...now,
                phase: 'stir',
                left: TIMES.stir,
                said,
                again: part > 1,
                routine: true,
            },
            event: 'stir',
        };
    }
    const left = now.left - dt;
    if (left > 0) return { caller: { ...now, left } };
    if (phase === 'breath')
        return {
            caller: { ...now, phase: 'talk', left: 0, said: 0 },
            event: 'line',
        };
    if (phase === 'stir')
        return {
            caller: { ...now, phase: 'look', left: TIMES.look },
            event: 'look',
        };
    if (phase === 'look') {
        if (now.again)
            return {
                caller: {
                    ...now,
                    phase: 'stir',
                    left: TIMES.twice,
                    again: false,
                },
                event: 'stir',
            };
        // Startled in the middle of a line: he says all of it again.
        if (!now.routine) return { caller: resumes() };
        if (now.line === 0) return { caller: goesOn(1) };
        return { caller: goesOn(0), event: 'part' };
    }
    // `asks` ends in the run: Bu has to answer first.
    return { caller: phase === 'eased' ? resumes() : now };
}
