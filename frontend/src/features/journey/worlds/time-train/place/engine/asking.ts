/** Who is asked what right now, and why the last answer was right or wrong. */
import type { Line, Text } from '../../../../data/types';
import type { Point, StreetEvent } from '../../../../street/chapter';
import {
    HELP_AFTER,
    limitOf,
    count,
    type Limit,
} from '../../../../street/logic/sentence';
import { answerTo, type Ask, type Pick } from '../logic/ask';

export type Reason = {
    text: Text;
    /** Nothing: it is only what Bu makes of it all. */
    right?: boolean;
    n: number;
    until: number;
};
export type Missed = Record<string, number>;

export function createAsking({
    emit,
    missed,
    onMiss,
}: {
    emit: (event: StreetEvent) => void;
    /** From the saved game. */
    missed: () => Missed;
    onMiss: (id: string) => void;
}) {
    let ask: Ask | undefined;
    let pick: Pick | undefined;
    let done: ((option?: number) => void) | undefined;
    let limit: Limit | undefined;
    let timed = true;
    let reason: Reason | undefined;
    let time = 0;
    let talks = false;
    let from: Point | undefined;
    const why = (text: Text, right?: boolean, seconds = right ? 9 : 14) =>
        (reason = {
            text,
            right,
            n: (reason?.n ?? 0) + 1,
            until: time + seconds,
        });
    const say = (all: readonly Line[]) => {
        // An exercise has nobody who answers.
        const lines = all.filter(({ en }) => en);
        if (lines.length) emit({ type: 'say', lines, from });
    };
    return {
        get ask() {
            return ask;
        },
        get pick() {
            return pick;
        },
        get on() {
            return !!ask || !!pick;
        },
        get limit() {
            return limit;
        },
        get reason() {
            return reason && time < reason.until ? reason : undefined;
        },
        why,
        hush() {
            reason = undefined;
        },
        timed(on: boolean) {
            timed = on;
            if (!on) limit = undefined;
        },
        talks(on: boolean) {
            talks = on;
        },
        /** Nobody hurries you at the first one. `at` is for speakers without a head. */
        question(to: Ask, then: () => void, hurry = false, at?: Point) {
            [ask, done, from] = [to, then, at];
            limit = hurry ? limitOf(to, false, timed) : undefined;
        },
        choose(to: Pick, then: (option: number) => void, at?: Point) {
            [pick, from] = [to, at];
            done = (option) => then(option!);
            limit = undefined;
        },
        drop() {
            ask = pick = done = limit = undefined;
        },
        /** What came of it, and the page of the notebook that helps now. */
        answer(pieces: readonly string[]) {
            if (!ask) return;
            const own = ask;
            const { right, line, replies, note } = answerTo(own, pieces);
            why(note, right);
            say([line, ...replies]);
            if (right) {
                const then = done;
                ask = done = limit = undefined;
                then?.();
            } else {
                onMiss(own.id);
                // Another try has as much time as the first.
                if (limit) limit = { ...limit, left: limit.total };
            }
            const misses = missed()[own.id] ?? 0;
            return {
                right,
                said: line.en,
                misses,
                page: !right && misses >= HELP_AFTER ? own.page : undefined,
            };
        },
        say(index: number) {
            const option = pick?.options[index];
            if (!pick || !option) return;
            const { id } = pick;
            why(option.note, !!option.right);
            const line: Line = {
                who: 'bu',
                en: option.en,
                vi: option.right ? option.vi : '',
            };
            say([line, ...(option.replies ?? [])]);
            if (option.right) {
                const then = done;
                pick = done = undefined;
                then?.(index);
            } else onMiss(id);
            return { right: !!option.right, said: option.en };
        },
        /** True when the time for a question has just run out. */
        step(dt: number) {
            time += dt;
            if (!ask || talks) return false;
            const { limit: left, over } = count(limit, dt);
            limit = left;
            return over;
        },
    };
}
export type Asking = ReturnType<typeof createAsking>;
