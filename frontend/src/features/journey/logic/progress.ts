/** What the browser remembers of one game. Nothing goes to a server. */
import { SUSPECTS, type Skill, type Suspect } from '../data/types';

const KEY = 'bandup.journey.detective';
const VERSION = 1;
/** So many wrong answers in one level open a side path. */
export const SIDE_AFTER = 3;

export type Progress = {
    v: number;
    culprit: Suspect;
    introSeen: boolean;
    done: number[];
    /** Ids of the questions answered wrong at least once. */
    wrong: string[];
    /** Side paths that are open, and those finished. */
    side: Skill[];
    sideDone: Skill[];
    ended: boolean;
};

/** Somebody else than the last time. */
export function draw(last?: Suspect, random = Math.random): Suspect {
    const left = SUSPECTS.filter((s) => s !== last);
    return left[Math.floor(random() * left.length)];
}

export const fresh = (culprit: Suspect): Progress => ({
    v: VERSION,
    culprit,
    introSeen: false,
    done: [],
    wrong: [],
    side: [],
    sideDone: [],
    ended: false,
});

export function load(): Progress {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
        if (saved?.v === VERSION && SUSPECTS.includes(saved.culprit))
            return { ...fresh(saved.culprit), ...saved };
    } catch {
        // No storage, or somebody else's text: a new game.
    }
    const game = fresh(draw());
    save(game);
    return game;
}

export function save(progress: Progress) {
    try {
        localStorage.setItem(KEY, JSON.stringify(progress));
    } catch {
        // Private windows: the game lasts as long as the tab.
    }
}

/** A finished level, with its wrong answers. */
export function finish(
    progress: Progress,
    level: number,
    wrong: string[],
    skill?: Skill,
): Progress {
    const opens =
        skill &&
        wrong.length >= SIDE_AFTER &&
        !progress.side.includes(skill) &&
        !progress.sideDone.includes(skill);
    return {
        ...progress,
        done: progress.done.includes(level)
            ? progress.done
            : [...progress.done, level],
        wrong: [...new Set([...progress.wrong, ...wrong])],
        side: opens ? [...progress.side, skill] : progress.side,
    };
}

/** The place to go to next: the first one after `from` that is not done, or else any. */
export function next(done: number[], from = 0): number {
    const all = Array.from({ length: 14 }, (_, i) => i + 1);
    return (
        all.find((n) => n > from && !done.includes(n)) ??
        all.find((n) => !done.includes(n)) ??
        14
    );
}

const MUTE_KEY = 'bandup.journey.muted';

export function loadMuted(): boolean {
    try {
        return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
        return false;
    }
}

export function saveMuted(muted: boolean) {
    try {
        localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
        // Only until the tab closes, then.
    }
}
