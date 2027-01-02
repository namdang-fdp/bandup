/** Questions put together from pieces, with a reason after every answer. Knows nothing of drawing. */
import type { Line, Text } from '../../../data/types';
import {
    count,
    HELP_AFTER,
    limitOf,
    sentence,
    type Limit,
    type Question,
} from '../../../street/logic/sentence';

/** Another sentence somebody may say here, and what comes of it. */
type Other = { line: Line; because: Text };
export type Ask<Id extends string = string> = Omit<Question<Id>, 'wrong'> & {
    wrong: readonly { piece?: string; line: Line }[];
    /** Why the right one is right. */
    because: Text;
    /** Correct English that does not help: the whole sentence, and the answer to it. */
    near?: readonly (Other & { says: string })[];
    /** For all the rest. */
    otherwise: Other;
};
/** `wrong` of the street is what the voices are made from; `near` and `otherwise` decide here. */
export const ask = <Id extends string>({
    near = [],
    otherwise,
    ...question
}: Omit<Ask<Id>, 'wrong'>): Ask<Id> => ({
    ...question,
    near,
    otherwise,
    wrong: [...near, otherwise].map(({ line }) => ({ line })),
});

export type Verdict = {
    right: boolean;
    said: string;
    line: Line;
    because: Text;
};
const isSame = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && a.every((piece, i) => piece === b[i]);

export function verdict(own: Ask, pieces: readonly string[]): Verdict {
    const said = sentence(own, pieces);
    if ([own.answer, ...(own.also ?? [])].some((each) => isSame(each, pieces)))
        return { right: true, said, line: own.reply, because: own.because };
    const other = own.near?.find(({ says }) => says === said) ?? own.otherwise;
    return { right: false, said, line: other.line, because: other.because };
}

/** One question after the other: which one is open, how long there is, and how often it went wrong. */
export function createAsker<Id extends string>(
    asks: readonly Ask<Id>[],
    /** Wrong tries at each question, from the saved game. It is changed. */
    missed: Partial<Record<Id, number>>,
) {
    const of = (id: Id) => asks.find((each) => each.id === id)!;
    let open: Ask<Id> | undefined;
    let limit: Limit | undefined;
    let timed = true;
    return {
        get now() {
            return open;
        },
        get limit() {
            return limit;
        },
        get timed() {
            return timed;
        },
        time(on: boolean) {
            timed = on;
            if (!on) limit = undefined;
        },
        /** `slow` gives all the time in the world: the first question, or one you know already. */
        open(id: Id, slow = false) {
            open = of(id);
            limit = limitOf(open, slow || !!missed[id], timed);
        },
        close() {
            open = undefined;
            limit = undefined;
        },
        /** True once, when the time is over. The question stays, without a limit. */
        step(dt: number) {
            const next = count(limit, dt);
            limit = next.limit;
            if (next.over && open) missed[open.id] = (missed[open.id] ?? 0) + 1;
            return next.over;
        },
        say(pieces: readonly string[]) {
            const own = open!;
            const result = verdict(own, pieces);
            const misses = missed[own.id] ?? 0;
            if (!result.right) {
                missed[own.id] = misses + 1;
                limit = undefined;
            }
            return {
                ...result,
                id: own.id,
                /** Right at the very first try. */
                first: result.right && !misses,
                help: !result.right && misses + 1 >= HELP_AFTER,
                misses,
            };
        },
    };
}
export type Asker<Id extends string = string> = ReturnType<
    typeof createAsker<Id>
>;
