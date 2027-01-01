/** Plays a chapter of the island with keys only, like a person: all it knows it reads from the run. */
import { expect } from 'vitest';
import type { Input } from '@/features/town/engine/player';
import type { Run } from '@/features/journey/street/chapter';
import { away, type Spot } from '@/features/journey/street/logic/spot';
import type { Ask } from '@/features/journey/worlds/rule-island/place/asks';
import type {
    Desk,
    DeskEvent,
} from '@/features/journey/worlds/rule-island/place/desk';

export type Keys = Input & { hold: boolean };
const IDLE: Keys = {
    x: 0,
    z: 0,
    run: false,
    jump: false,
    use: false,
    hold: false,
};
const DT = 1 / 30;

type Played = Run & { desk: Desk };
export function player<R extends Played>(
    make: (emit: (event: DeskEvent) => void) => R,
) {
    const events: DeskEvent[] = [];
    let quiet = 0;
    function start(): R {
        const made: R = make((event) => {
            events.push(event);
            if (event.type === 'mission') run.save();
            if (event.type !== 'say' && event.type !== 'hear') return;
            quiet = 0.6;
            run?.talks?.(true);
        });
        return made;
    }
    let run = start();
    /** One picture. Talking ends after a moment. */
    function step(keys: Partial<Keys> = {}) {
        run.step({ ...IDLE, ...keys }, DT);
        if (quiet > 0 && (quiet -= DT) <= 0) run.talks?.(false);
    }
    const me = {
        get run() {
            return run;
        },
        events,
        step,
        wait(seconds: number, keys: Partial<Keys> = {}) {
            for (let time = 0; time < seconds; time += DT) step(keys);
        },
        until(
            what: string,
            done: () => boolean,
            keys: Partial<Keys> | (() => Partial<Keys>) = {},
            most = 60,
        ) {
            for (let time = 0; !done(); time += DT) {
                if (time > most)
                    throw new Error(
                        `never: ${what} ${JSON.stringify(run.probe?.())}`,
                    );
                step(typeof keys === 'function' ? keys() : keys);
            }
        },
        /** Walks straight there, or as far as `stop` lets it. */
        go(
            to: Spot,
            {
                near = 0.25,
                keys = {},
                stop = () => false,
                most = 40,
            }: {
                near?: number;
                keys?: Partial<Keys> | (() => Partial<Keys> | undefined);
                stop?: () => boolean;
                most?: number;
            } = {},
        ) {
            me.until(
                `at ${to.x}, ${to.z}`,
                () => stop() || away(run.walk.you, to) < near,
                () => {
                    const more = typeof keys === 'function' ? keys() : keys;
                    // Nothing: stand still.
                    if (!more) return {};
                    const { you } = run.walk;
                    const [dx, dz] = [to.x - you.x, to.z - you.z];
                    return {
                        x: Math.abs(dx) > 0.1 ? Math.sign(dx) : 0,
                        z: Math.abs(dz) > 0.1 ? Math.sign(dz) : 0,
                        ...more,
                    };
                },
                most,
            );
        },
        use(kind: string) {
            expect(run.walk.near?.kind).toBe(kind);
            step({ use: true });
        },
        /** Waits until this is asked. */
        asked(id: string) {
            me.until(
                `asked ${id}`,
                () => run.desk.asking?.id === id && !run.desk.plays,
            );
        },
        say: (...pieces: string[]) => run.desk.answer(pieces)!,
        answer(id: string) {
            me.asked(id);
            return me.say(...run.desk.asking!.answer);
        },
        choose(id: string, right = true) {
            me.until(
                `choose ${id}`,
                () => run.desk.choosing?.choice.id === id && !run.desk.plays,
            );
            const { options } = run.desk.choosing!.choice;
            run.desk.pick(options.findIndex((each) => !!each.right === right));
        },
        reload() {
            run.save();
            run = start();
        },
        heard: () =>
            events.flatMap((event) =>
                event.type === 'say'
                    ? event.lines.map(({ en }) => en)
                    : event.type === 'hear'
                      ? [event.line.en]
                      : [],
            ),
    };
    return me;
}

/** Every way to lay some of the pieces in a row. */
export function* orders({ pieces }: Ask): Generator<string[]> {
    function* more(row: string[]): Generator<string[]> {
        if (row.length) yield row;
        for (const piece of pieces)
            if (!row.includes(piece)) yield* more([...row, piece]);
    }
    yield* more([]);
}
