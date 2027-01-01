/** What the four parts of the boss get from the run, and what they give back. */
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Line } from '../../../data/types';
import type { Point, Run, StreetEvent, Target } from '../../chapter';
import type { Walker } from '../../engine/walker';
import type { Spot } from '../../logic/spot';
import type { GuestId, ProofId } from '../data/talk';
import type { Boss } from '../logic/boss';

export type Keys = Input & { hold?: boolean };
export const STILL: Keys = {
    x: 0,
    z: 0,
    run: false,
    jump: false,
    use: false,
    hold: false,
};

export type Near = Target &
    (
        | { kind: 'door' }
        | { kind: 'rope'; id: string; part: number }
        | { kind: 'proof'; id: ProofId }
        | { kind: 'throw' }
        | { kind: 'present' }
        | { kind: 'tin' }
        | { kind: 'guest'; id: GuestId }
    );

export type Event =
    | StreetEvent
    /** It is dark for a moment, and you are somewhere else. */
    | { type: 'cut' }
    /** The Fox reads the statement from its beginning. */
    | { type: 'read'; slow: boolean }
    /** He stops in the middle of it. */
    | { type: 'hush' }
    /** A round is lost: the notebook opens at the page that helps. */
    | { type: 'lost'; page: number }
    | { type: 'card' }
    | { type: 'puff'; at: Spot }
    | { type: 'dizzy' }
    | { type: 'late' }
    | { type: 'tune' }
    | { type: 'hat' }
    | { type: 'over' };

/** What the run lends to its parts. */
export type Stagehand = {
    readonly game: Boss;
    change: (to: Boss) => void;
    walk: Walker;
    emit: (event: Event) => void;
    say: (lines: readonly Line[], from?: Point) => void;
    effect: (name: string, at?: Spot) => void;
    random: () => number;
    /** Somebody says something. */
    readonly talks: boolean;
};

export type Part = {
    step: (keys: Keys, dt: number) => void;
    targets: () => Iterable<Near>;
    act: (near: Near) => void;
    solids: () => Box[];
    readonly shot?: Run['shot'];
};

/**
 * Goes on when all is said, or after `most` seconds: a voice that never ends must not hold you up.
 * Call it in every frame. True once.
 */
export function createWait(talks: () => boolean) {
    let left: number | undefined;
    let least = 0;
    return {
        for(most: number, atLeast = 0.25) {
            left = most;
            least = atLeast;
        },
        get on() {
            return left !== undefined;
        },
        step(dt: number) {
            if (left === undefined) return false;
            left -= dt;
            least -= dt;
            if (left > 0 && (talks() || least > 0)) return false;
            left = undefined;
            return true;
        },
    };
}
