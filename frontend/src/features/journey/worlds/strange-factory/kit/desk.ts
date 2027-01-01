/** What is asked, explained and answered, one thing at a time. The same in every chapter of this world. */
import type { Line, Pose, Text, Who } from '../../../data/types';
import type { StreetEvent } from '../../../street/chapter';
import { count, HELP_AFTER, type Limit } from '../../../street/logic/sentence';
import { judgeAsk, spokenBy, type Ask } from './ask';

/** Before a part begins: what was found, why this comes next, and how it goes. */
export type Brief = {
    title: Text;
    found?: Text;
    why: Text;
    steps: readonly Text[];
};
export type Face = { who: Who; pose: Pose };
export type Verdict = {
    /** Counts up. */
    n: number;
    right: boolean;
    /** Over it, when there was no answer to give. */
    head?: Text;
    /** What was said or read, with its meaning once it is right. */
    text?: Text;
    why: string;
    face?: Face;
    /** On the other side of the screen, when you are on the left. */
    aside?: boolean;
    /** Until Enter. Otherwise it stays at the side while you go on. */
    waits: boolean;
};
export type DeskEvent =
    | StreetEvent
    /** Draw it again. */
    | { type: 'desk' }
    | { type: 'answer'; right: boolean }
    | { type: 'built'; text: string; misses: number }
    | { type: 'help'; page?: number }
    /** The picture is dark for a moment. */
    | { type: 'cut' }
    | { type: 'over' };

export const SECONDS = 25;
/** Nobody speaks for longer: then a voice was lost on its way, and the story goes on. */
const LOST = 45;

export type Desk = ReturnType<typeof createDesk>;

export function createDesk(
    emit: (event: DeskEvent) => void,
    /** How often each sentence went wrong: a part of the saved game. */
    missed: Record<string, number>,
) {
    let brief: Brief | undefined;
    let ask: Ask | undefined;
    let verdict: Verdict | undefined;
    let limit: Limit | undefined;
    let timed = true;
    let talks = false;
    let n = 0;
    let onward: (() => void) | undefined;
    let solved: (() => void) | undefined;
    let slipped: ((pieces: readonly string[]) => void) | undefined;
    let late: (() => void) | undefined;

    /** What comes when everybody has spoken. */
    let cue: { then: () => void; wait: number } | undefined;

    const tell = () => emit({ type: 'desk' });
    const desk = {
        get brief() {
            return brief;
        },
        get ask() {
            // The answer is read before the next one comes.
            return verdict?.waits || brief ? undefined : ask;
        },
        get verdict() {
            return verdict;
        },
        get limit() {
            return limit;
        },
        get talks() {
            return talks;
        },
        /** Bu stands still and no keys hang over things. */
        get busy() {
            return !!brief || !!verdict?.waits || !!ask;
        },
        /** Something has to be read to the end first. */
        get reads() {
            return !!brief || !!verdict?.waits;
        },
        talk(on: boolean) {
            talks = on;
        },
        timed(on: boolean) {
            timed = on;
            if (!on) limit = undefined;
        },
        get isTimed() {
            return timed;
        },
        say(
            lines: readonly Line[],
            from?: { x: number; y: number; z: number },
        ) {
            emit({ type: 'say', lines, from });
        },
        /** Goes on when nobody speaks any more, and not before so many seconds. */
        after(then: () => void, wait = 0.5) {
            cue = { then, wait };
        },
        get cued() {
            return !!cue;
        },
        show(next: Brief, then?: () => void) {
            brief = next;
            verdict = undefined;
            onward = then;
            tell();
        },
        /** Says whether something you did was right, and why. */
        judge(
            right: boolean,
            why: string,
            more: {
                head?: Text;
                text?: Text;
                face?: Face;
                aside?: boolean;
                waits?: boolean;
                then?: () => void;
            } = {},
        ) {
            verdict = {
                n: ++n,
                right,
                why,
                head: more.head,
                text: more.text,
                face: more.face,
                aside: more.aside,
                waits: !!more.waits,
            };
            onward = more.then;
            emit({ type: 'answer', right });
            tell();
        },
        clear() {
            if (!verdict || verdict.waits) return;
            verdict = undefined;
            tell();
        },
        open(
            next: Ask,
            then: () => void,
            more: {
                seconds?: number;
                wrong?: (pieces: readonly string[]) => void;
                late?: () => void;
            } = {},
        ) {
            ask = next;
            solved = then;
            slipped = more.wrong;
            late = more.late;
            if (!verdict?.waits) verdict = undefined;
            limit =
                more.seconds && timed
                    ? { total: more.seconds, left: more.seconds }
                    : undefined;
            tell();
        },
        /** You walk away from it, or somebody takes you away. */
        close() {
            ask = undefined;
            limit = undefined;
            tell();
        },
        answer(pieces: readonly string[]) {
            const now = desk.ask;
            if (!now || !pieces.length) return;
            const { right, line, why } = judgeAsk(now, pieces);
            const text = spokenBy(now, pieces);
            const { right: glad = 'happy', wrong: odd = 'confused' } =
                now.faces ?? {};
            if (!right) {
                missed[now.id] = (missed[now.id] ?? 0) + 1;
                desk.judge(false, why, {
                    text: { en: text, vi: '' },
                    face: { who: now.to, pose: odd },
                });
                if (line) desk.say([line]);
                if (missed[now.id] >= HELP_AFTER)
                    emit({ type: 'help', page: now.page });
                slipped?.(pieces);
                return false;
            }
            const then = solved;
            ask = undefined;
            limit = undefined;
            emit({ type: 'built', text, misses: missed[now.id] ?? 0 });
            emit({ type: 'help' });
            desk.say([{ who: 'bu', en: text, vi: now.meaning }]);
            desk.judge(true, why, {
                text: { en: text, vi: now.meaning },
                face: { who: now.to, pose: glad },
                waits: true,
                then,
            });
            return true;
        },
        /** Enter: you have read it. */
        next() {
            if (!brief && !verdict?.waits) return;
            brief = undefined;
            verdict = undefined;
            const then = onward;
            onward = undefined;
            then?.();
            tell();
        },
        step(dt: number) {
            if (cue && !desk.reads) {
                cue.wait -= dt;
                if (cue.wait <= 0 && (!talks || cue.wait < -LOST)) {
                    const { then } = cue;
                    cue = undefined;
                    then();
                    tell();
                }
            }
            if (!ask || desk.reads || talks) return;
            const { limit: to, over } = count(limit, dt);
            limit = to;
            if (over) late?.();
        },
    };
    return desk;
}
