/** What every chapter of the factory is tested with: time, keys, and somebody who reads along. */
import type { AnyEvent, Run } from '@/features/journey/street/chapter';
import type { Desk } from '@/features/journey/worlds/strange-factory/kit/desk';
import {
    judgeAsk,
    type Ask,
} from '@/features/journey/worlds/strange-factory/kit/ask';
import { expect } from 'vitest';

export const STILL = { x: 0, z: 0, run: false, jump: false, use: false };
type Keys = Partial<typeof STILL & { hold: boolean }>;
type DeskRun = Run & { desk: Desk };

export function player<R extends DeskRun>(run: R) {
    const play = {
        /** Seconds of it, in frames. */
        wait(seconds: number, keys: Keys = {}) {
            for (let time = 0; time < seconds; time += 1 / 30)
                run.step({ ...STILL, ...keys }, 1 / 30);
        },
        until(done: () => unknown, keys: Keys = {}, most = 90) {
            for (let time = 0; time < most; time += 1 / 30) {
                if (done()) return;
                run.step({ ...STILL, ...keys }, 1 / 30);
            }
            throw new Error(`never: ${done}`);
        },
        use() {
            run.step({ ...STILL, use: true }, 1 / 30);
        },
        /** Stands somewhere, without the way there. */
        stand(x: number, z: number) {
            run.walk.put({ x, z });
            play.wait(0.05);
        },
        /** Reads all there is to read. */
        read() {
            for (let i = 0; i < 9 && run.desk.reads; i++) {
                run.desk.next();
                play.wait(0.05);
            }
        },
        /** With real keys: in a straight line. */
        walk(x: number, z: number, most = 20) {
            const { you } = run.walk;
            for (let time = 0; time < most; time += 1 / 30) {
                const [dx, dz] = [x - you.x, z - you.z];
                if (Math.abs(dx) < 0.12 && Math.abs(dz) < 0.12) return;
                run.step(
                    {
                        ...STILL,
                        x: Math.abs(dx) > 0.1 ? Math.sign(dx) : 0,
                        z: Math.abs(dz) > 0.1 ? Math.sign(dz) : 0,
                    },
                    1 / 30,
                );
            }
            throw new Error(`no way to ${x}, ${z}: at ${you.x}, ${you.z}`);
        },
    };
    return play;
}

/** Keeps what happened. */
export function listener() {
    const events: AnyEvent[] = [];
    const said = () =>
        events.flatMap((event) =>
            event.type === 'say'
                ? (event as unknown as { lines: { en: string }[] }).lines.map(
                      ({ en }) => en,
                  )
                : [],
        );
    return {
        events,
        said,
        emit: (event: AnyEvent) => void events.push(event),
        count: (type: string) =>
            events.filter((event) => event.type === type).length,
    };
}

/** Every order of every choice of these pieces. */
function* orders(
    pieces: readonly string[],
    most: number,
): Generator<readonly string[]> {
    for (const piece of pieces) {
        yield [piece];
        if (most > 1)
            for (const rest of orders(
                pieces.filter((each) => each !== piece),
                most - 1,
            ))
                yield [piece, ...rest];
    }
}

/** Only the answers that are written down are right, and every try gets its reason. */
export function checkAsk(ask: Ask) {
    const right = [ask.answer, ...(ask.also ?? [])].map((each) =>
        each.join(' '),
    );
    for (const each of right.flatMap(() => [ask.answer, ...(ask.also ?? [])]))
        for (const piece of each) expect(ask.pieces).toContain(piece);
    // Never laid out as the answer
    expect(ask.pieces.slice(0, ask.answer.length).join(' ')).not.toBe(right[0]);
    for (const pieces of orders(ask.pieces, Math.min(5, ask.pieces.length))) {
        const { right: is, why, line } = judgeAsk(ask, pieces);
        expect(is, pieces.join(' ')).toBe(right.includes(pieces.join(' ')));
        expect(why.length).toBeGreaterThan(15);
        // Somebody reacts, unless what happens is the answer
        const quiet = ask.slips.some((slip) => slip.quiet && slip.why === why);
        if (!is) expect(!!line?.en).toBe(!quiet);
    }
    for (const { when, why } of ask.slips) {
        if (typeof when === 'string') expect(ask.pieces).toContain(when);
        expect(why.length).toBeGreaterThan(15);
    }
}
