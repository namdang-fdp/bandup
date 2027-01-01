/**
 * What every chapter of the island does in the same way: somebody speaks, something is only heard,
 * Bu puts a sentence together or chooses, and the reason comes after it. Knows nothing of drawing.
 */
import type { Line, Pose, Text, Who } from '../../../data/types';
import type { Point, StreetEvent } from '../../../street/chapter';
import { HELP_AFTER } from '../../../street/logic/sentence';
import type { Spot } from '../../../street/logic/spot';
import { judge, type Ask, type Choice, type Verdict } from './asks';

/** Only to be heard: it is written down when Bu has understood it. */
export type Heard = Line & {
    id: string;
    /** With written words instead of sound this part stays away. */
    cover: string;
    /** Where the sound comes from, like "Loa". */
    by: Text;
    /** The drum goes over it. */
    drum?: boolean;
};

export type DeskEvent =
    | StreetEvent
    | { type: 'hear'; line: Heard }
    /** A sentence was put together after so many wrong tries. */
    | { type: 'built'; text: string; misses: number }
    | { type: 'help'; page?: number }
    | { type: 'answer'; right: boolean }
    | { type: 'note'; text: Text }
    /** Something louder cuts off who is speaking. */
    | { type: 'hush' }
    | { type: 'tune' }
    /** It is dark for a moment, and you are somewhere else. */
    | { type: 'cut' }
    | { type: 'over' };

/** Wait so many seconds or until all is said, do something, or say something and wait for it. */
export type Cue = number | 'said' | (() => void) | readonly Line[];

const isLines = (cue: Cue): cue is readonly Line[] => Array.isArray(cue);
/** Seconds to say a few lines, when nobody tells when they end. */
const lengthOf = (lines: readonly Line[]) =>
    lines.reduce(
        (sum, { en, vi }) => sum + 1 + en.length * 0.05 + vi.length * 0.016,
        0,
    );

/** `hint`: nothing is wrong, but something is missing or could be better. */
export type Tone = 'right' | 'wrong' | 'hint';

export type Saved = {
    v: number;
    solved: readonly string[];
    missed: Readonly<Record<string, number>>;
    time: number;
};
export const count = (missed: Saved['missed'], id: string) => ({
    ...missed,
    [id]: (missed[id] ?? 0) + 1,
});

type Rules = {
    emit: (event: DeskEvent) => void;
    /** One more mistake at this one. Returns how many there are. */
    missed: (id: string) => number;
    /** Whether anything can be heard now. Without it: always. */
    hears?: () => boolean;
};

export function createDesk({ emit, missed, hears }: Rules) {
    const listeners = new Set<() => void>();
    let version = 0;
    const change = () => {
        version++;
        listeners.forEach((tell) => tell());
    };

    let talking = false;
    let asking:
        | { ask: Ask; done: (verdict: Verdict) => void; misses: number }
        | undefined;
    let choosing:
        | {
              choice: Choice;
              done: () => void;
              wrong: readonly number[];
              fail?: (i: number) => void;
          }
        | undefined;
    let reason: { tone: Tone; text: Text; n: number; left: number } | undefined;
    let heard: Heard | undefined;
    /** What was heard and is understood by now. */
    const known = new Set<string>();
    const moods = new Map<Who, Pose>();

    /* One cue after the other */
    let cues: Cue[] = [];
    let left = 0;
    /** Seconds that the last lines take. */
    let long = 0;
    let waits: { most: number; least: number; on: boolean } | undefined;
    /** Counts up whenever something else is played. */
    let turn = 0;
    function next() {
        const mine = turn;
        for (;;) {
            // What was just done may have begun something of its own.
            if (mine !== turn) return;
            const cue = cues.shift();
            // Now there is time for what you choose or put together.
            if (cue === undefined) return change();
            if (typeof cue === 'number') {
                left = cue;
                return;
            }
            if (isLines(cue)) {
                // First, because the street answers at once.
                waits = { most: 0, least: 0, on: false };
                say(cue);
                waits = { ...waits, most: long * 2 + 6, least: long };
                return;
            }
            if (cue === 'said') {
                waits = { most: long * 2 + 6, least: long, on: talking };
                return;
            }
            cue();
        }
    }

    function say(lines: readonly Line[], from?: Point) {
        if (!lines.length) return;
        long = lengthOf(lines);
        emit({ type: 'say', lines, from });
    }
    function why(tone: Tone, text: Text) {
        reason = {
            tone,
            text,
            n: (reason?.n ?? 0) + 1,
            left: 4 + text.vi.length * 0.055,
        };
        change();
    }

    return {
        subscribe(tell: () => void) {
            listeners.add(tell);
            return () => void listeners.delete(tell);
        },
        get version() {
            return version;
        },
        say,
        why,
        effect: (name: string, at: Spot) => emit({ type: 'effect', name, at }),
        /** Only the sound. It stays on the desk to be heard again, until `hush`. */
        hear(line: Heard) {
            heard = line;
            long = lengthOf([line]);
            change();
            emit({ type: 'hear', line });
        },
        again() {
            if (heard && (hears?.() ?? true))
                emit({ type: 'hear', line: heard });
        },
        get heard() {
            return heard;
        },
        hush() {
            heard = undefined;
            change();
        },
        /** Bu has understood it: now it is written there, with its meaning. */
        reveal(id: string) {
            if (known.has(id)) return;
            known.add(id);
            change();
        },
        knows: (id: string) => known.has(id),

        ask(ask: Ask, done: (verdict: Verdict) => void) {
            asking = { ask, done, misses: 0 };
            change();
        },
        get asking() {
            return asking?.ask;
        },
        /** Bu says it. */
        answer(pieces: readonly string[]) {
            if (!asking) return;
            const { ask, done } = asking;
            const verdict = judge(ask, pieces);
            const { right, reply, text } = verdict;
            const line: Line = {
                who: 'bu',
                en: text,
                vi: right ? ask.meaning : '',
            };
            if (right) {
                emit({ type: 'built', text, misses: asking.misses });
                emit({ type: 'help' });
                asking = undefined;
            } else if (verdict.miss) {
                asking.misses++;
                if (missed(ask.id) >= HELP_AFTER)
                    emit({ type: 'help', page: ask.page });
            }
            emit({ type: 'answer', right });
            why(right ? 'right' : verdict.free ? 'hint' : 'wrong', verdict.why);
            say(right && ask.quiet ? [line] : [line, reply]);
            done(verdict);
            change();
            return verdict;
        },
        /** Away with the pieces, for now. */
        drop() {
            asking = undefined;
            choosing = undefined;
            change();
        },

        choose(choice: Choice, done: () => void, fail?: (i: number) => void) {
            choosing = { choice, done, wrong: [], fail };
            change();
        },
        get choosing() {
            return choosing;
        },
        pick(i: number) {
            const option = choosing?.choice.options[i];
            if (!choosing || !option || choosing.wrong.includes(i)) return;
            const { done, fail, choice } = choosing;
            const right = !!option.right;
            emit({ type: 'answer', right });
            if (!right) {
                missed(choice.id);
                choosing = { ...choosing, wrong: [...choosing.wrong, i] };
            } else choosing = undefined;
            why(right ? 'right' : 'wrong', option.why);
            if (option.line) say([option.line]);
            if (right) done();
            else fail?.(i);
            change();
        },

        get reason() {
            return reason;
        },

        /** The face somebody makes, until the next one. */
        feel(who: Who, pose?: Pose) {
            if (pose) moods.set(who, pose);
        },
        mood: (who: Who) => moods.get(who),

        /** Plays this, and forgets what was still to come. */
        play(...list: Cue[]) {
            cues = list;
            turn++;
            left = 0;
            waits = undefined;
            next();
        },
        /** Something is being told: you cannot do anything else. */
        get plays() {
            return cues.length > 0 || left > 0 || !!waits;
        },
        talks(on: boolean) {
            talking = on;
            if (on && waits) waits.on = true;
        },
        get talking() {
            return talking;
        },
        step(dt: number) {
            if (reason && !asking && !choosing) {
                reason.left -= dt;
                if (reason.left <= 0) {
                    reason = undefined;
                    change();
                }
            }
            if (waits) {
                waits.most -= dt;
                waits.least -= dt;
                const over = waits.on ? !talking : waits.least <= 0;
                if (!over && waits.most > 0) return;
                waits = undefined;
                next();
            } else if (left > 0) {
                left -= dt;
                if (left <= 0) {
                    left = 0;
                    next();
                }
            }
        },
    };
}
export type Desk = ReturnType<typeof createDesk>;
