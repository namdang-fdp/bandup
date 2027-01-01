/** Plays a chapter of the forest with keys only, like a person: all it knows it reads from the run. */
import { expect } from 'vitest';
import type { Run } from '@/features/journey/street/chapter';
import { away, type Spot } from '@/features/journey/street/logic/spot';
import type { Ask } from '@/features/journey/worlds/if-forest/kit/ask';
import type {
    Event,
    Hand,
    Keys,
    Saved,
} from '@/features/journey/worlds/if-forest/kit/hand';

export const DT = 1 / 30;
export const IDLE: Keys = {
    x: 0,
    z: 0,
    run: false,
    jump: false,
    use: false,
    hold: false,
};
type Plays = Run & { hand: Hand<Saved & Record<string, unknown>> };

export function player<R extends Run>(
    start: (emit: (event: Event) => void) => R,
) {
    const events: Event[] = [];
    let quiet = 0;
    let run: R;
    const open = () =>
        start((event) => {
            events.push(event);
            if (event.type === 'say') {
                quiet = event.lines.length * 1.5;
                run.talks?.(true);
            }
            if (event.type === 'mission') run.save();
        });
    run = open();
    const hand = () => (run as unknown as Plays).hand;
    const me = {
        get run() {
            return run;
        },
        events,
        get game() {
            return hand().game;
        },
        /** The page is loaded again. */
        reload() {
            run.save();
            quiet = 0;
            run = open();
        },
        said: (words: string) =>
            events.some(
                (event) =>
                    event.type === 'say' &&
                    event.lines.some(({ en }) => en.includes(words)),
            ),
        step(keys: Partial<Keys> = {}) {
            if (quiet > 0) {
                quiet -= DT;
                if (quiet <= 0) run.talks?.(false);
            }
            run.step({ ...IDLE, ...keys }, DT);
        },
        wait(seconds: number, keys: Partial<Keys> = {}) {
            for (let t = 0; t < seconds; t += DT) me.step(keys);
        },
        until(
            done: () => unknown,
            keys: () => Partial<Keys> = () => ({}),
            most = 60,
        ) {
            for (let t = 0; t < most; t += DT) {
                if (done()) return;
                me.step(keys());
            }
            throw new Error(`Stuck: ${JSON.stringify(run.probe?.())}`);
        },
        towards: (to: Spot, runs = false): Partial<Keys> => ({
            x: Math.sign(Math.round((to.x - run.walk.you.x) * 6)),
            z: Math.sign(Math.round((to.z - run.walk.you.z) * 6)),
            run: runs && away(run.walk.you, to) > 0.8,
        }),
        go(to: Spot, { near = 0.25, runs = false } = {}) {
            me.until(
                () => away(run.walk.you, to) < near,
                () => me.towards(to, runs),
            );
        },
        /** E, at what is near. */
        use(kind: string) {
            me.until(() => run.walk.near?.kind === kind, undefined, 20);
            me.step({ use: true });
            me.step();
        },
        /** The reason after the last answer. */
        get note() {
            return hand().note;
        },
        get asking() {
            return hand().asking;
        },
        say(pieces: readonly string[]) {
            expect(hand().asking).toBeDefined();
            const result = hand().answer(pieces)!;
            // Never without a reason, in Vietnamese
            expect(hand().note?.right).toBe(result.right);
            expect(hand().note?.text.vi.length).toBeGreaterThan(10);
            return result;
        },
        /** Waits for this sentence, and says it. With `wrong`, all that is wrong first. */
        answer({ id, answer, also = [], wrong, pieces }: Ask, tries = false) {
            me.until(() => hand().asking?.id === id);
            if (tries) {
                for (const { pieces: decoys, line } of wrong)
                    for (const decoy of decoys) {
                        expect(me.say([decoy]).right).toBe(false);
                        expect(me.said(line.en)).toBe(true);
                        expect(hand().asking?.id).toBe(id);
                    }
                expect(me.say(answer.slice(0, 2)).right).toBe(false);
                expect(me.say(answer.toReversed()).right).toBe(false);
                expect(me.game.missed[id]).toBeGreaterThan(2);
                expect(pieces).toEqual(expect.arrayContaining([...answer]));
            }
            expect(me.say(tries && also.length ? also[0] : answer).right).toBe(
                true,
            );
        },
    };
    return me;
}
/** What has to be true of every sentence with pieces. */
export function checkAsks(asks: readonly Ask[]) {
    for (const ask of asks) {
        expect(new Set(ask.pieces).size, ask.id).toBe(ask.pieces.length);
        for (const right of [ask.answer, ...(ask.also ?? [])])
            for (const piece of right) expect(ask.pieces).toContain(piece);
        for (const { pieces } of ask.wrong)
            for (const piece of pieces) {
                expect(ask.pieces).toContain(piece);
                expect(ask.answer).not.toContain(piece);
            }
        // Not in the order of the answer already
        expect(
            ask.pieces.filter((piece) => ask.answer.includes(piece)),
            ask.id,
        ).not.toEqual(ask.answer);
    }
}
