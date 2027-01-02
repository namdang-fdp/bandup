import { expect } from 'vitest';
import type { Run } from '@/features/journey/street/chapter';
import type {
    Event,
    Keys,
} from '@/features/journey/worlds/tomorrow-station/kit/stage';
import type { Puzzle } from '@/features/journey/worlds/tomorrow-station/kit/words';
import type { Spot } from '@/features/journey/street/logic/spot';

const STILL: Keys = {
    x: 0,
    z: 0,
    run: false,
    jump: false,
    use: false,
    hold: false,
};
const DT = 1 / 30;

/** Everything that was said and heard, for one run without a picture. */
export function createPlayer<R extends Run>(
    start: (emit: (event: Event) => void) => R,
) {
    const events: Event[] = [];
    const run = start((event) => events.push(event));
    const step = (keys: Partial<Keys> = {}) =>
        run.step({ ...STILL, ...keys }, DT);
    return {
        run,
        events,
        step,
        wait(seconds: number, keys: Partial<Keys> = {}) {
            for (let time = 0; time < seconds; time += DT) step(keys);
        },
        /** Goes on until this is true. */
        until(is: () => unknown, seconds = 120, keys: Partial<Keys> = {}) {
            for (let time = 0; time < seconds; time += DT) {
                if (is()) return;
                step(keys);
            }
            expect.fail(`never: ${is}`);
        },
        /** Stands there, and presses E. */
        press(at: Spot, kind?: string, id?: string) {
            run.walk.put(at);
            step();
            if (kind) expect(run.walk.near?.kind).toBe(kind);
            if (id) expect(run.walk.near?.id).toBe(id);
            step({ use: true });
        },
        said: () =>
            events.flatMap((event) =>
                event.type === 'say' && 'lines' in event
                    ? event.lines.map(({ en }) => en)
                    : [],
            ),
        count: (type: string) =>
            events.filter((event) => event.type === type).length,
    };
}

/** Every order of some of these, at most so many at once. */
export function orders(
    pieces: readonly string[],
    most = pieces.length,
): string[][] {
    if (!most) return [[]];
    return [
        [],
        ...pieces.flatMap((piece) =>
            orders(
                pieces.filter((each) => each !== piece),
                most - 1,
            ).map((rest) => [piece, ...rest]),
        ),
    ];
}
export const isRight = (
    { answer, also = [] }: Pick<Puzzle, 'answer' | 'also'>,
    pieces: readonly string[],
) => [answer, ...also].some((each) => each.join('|') === pieces.join('|'));
