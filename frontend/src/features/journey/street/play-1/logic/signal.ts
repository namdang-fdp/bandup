/** A place with a phone signal: you look for it, stand in it, and it gets smaller. Only the rules. */

/** Metres. */
const LARGE = 1.6;
const SMALL = 0.5;
/** Seconds from large to nothing. */
export const LIFE = 20;
/** Seconds without any signal after it has run out. */
const DEAD = 2.4;
/** Seconds you may be outside. */
const GRACE = 0.45;
const RIGHT = 0.45;
const WRONG = 0.2;
/** Somebody who steps out finds at least this much when they come back. */
const AGAIN = 0.6;

export type Signal = {
    /** You look for it, you are in it, or there is none anywhere. */
    phase: 'hunt' | 'on' | 'dead';
    /** How much is left, from 0 to 1. */
    left: number;
    wait: number;
    outside: number;
    /** How often it ran out: each time it comes back somewhere else. */
    moves: number;
};

export const search = (wait = 0): Signal => ({
    phase: wait ? 'dead' : 'hunt',
    left: 1,
    wait,
    outside: 0,
    moves: 0,
});

export const radius = ({ left }: Pick<Signal, 'left'>) =>
    SMALL + (LARGE - SMALL) * left;

/** `cut` also when you have walked out yourself. */
export type Turn = 'on' | 'cut';
export function tick(
    signal: Signal,
    /** How far you are from the middle; Infinity when you are not high enough. */
    far: number,
    /** Without it you have all the time you want. */
    shrinks: boolean,
    dt: number,
): { signal: Signal; turn?: Turn } {
    const inside = far < radius(signal);
    if (signal.phase === 'dead') {
        const wait = signal.wait - dt;
        return {
            signal:
                wait > 0
                    ? { ...signal, wait }
                    : { ...signal, phase: 'hunt', wait: 0 },
        };
    }
    if (signal.phase === 'hunt')
        return inside
            ? { signal: { ...signal, phase: 'on', outside: 0 }, turn: 'on' }
            : { signal };
    const left = shrinks ? signal.left - dt / LIFE : signal.left;
    if (left <= 0)
        return {
            signal: { ...search(DEAD), moves: signal.moves + 1 },
            turn: 'cut',
        };
    const outside = inside ? 0 : signal.outside + dt;
    if (outside > GRACE)
        return {
            signal: {
                ...signal,
                phase: 'hunt',
                left: Math.max(AGAIN, left),
                outside: 0,
            },
            turn: 'cut',
        };
    return { signal: { ...signal, left, outside } };
}

/** A right answer makes it larger again. A wrong one never ends it alone. */
export const answered = (signal: Signal, right: boolean): Signal => ({
    ...signal,
    left: right
        ? Math.min(1, signal.left + RIGHT)
        : Math.max(Math.min(signal.left, 0.1), signal.left - WRONG),
});

/** On the phone, from 0 to 4. */
export function bars({ phase, left }: Signal, far: number, fooled: boolean) {
    if (phase === 'on') return 2 + Math.min(2, Math.floor(left * 3));
    if (phase === 'dead') return 0;
    return fooled || far < LARGE + 1.6 ? 1 : 0;
}

/** Seconds from one beep to the next: quicker when you come near. */
export const pause = (far: number) => Math.max(0.16, Math.min(1.5, far * 0.13));
