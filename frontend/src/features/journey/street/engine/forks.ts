/** Turnings in a chase: somebody calls where to go, until you go there. */
import type { Point } from '../chapter';
import type { Line } from '../../data/types';
import { within, type Area, type Spot } from '../logic/spot';

/** Seconds between two calls at a fork. */
const AGAIN = 6.5;

export type Fork<Way extends string = string> = {
    call: Line;
    right: Way;
    wrong: readonly Way[];
};

export function createForks<Way extends string>({
    forks,
    calls,
    ways,
    at,
    turn,
    say,
}: {
    forks: readonly Fork<Way>[];
    /** While you are in `area`, the one at `from` calls. One for every fork. */
    calls: readonly { area: Area; from: Point }[];
    /** You took this way when you are here. */
    ways: Record<Way, Area>;
    /** The fork you are at. */
    at: () => number;
    /** You took a way. The right one brings you to the next fork. */
    turn: (way: Way) => void;
    say: (line: Line, from: Point) => void;
}) {
    let callIn = 0;
    let last: Way | undefined;
    return {
        /** The first call comes so many seconds from now. */
        start(seconds: number) {
            callIn = seconds;
        },
        step(you: Spot, dt: number) {
            const spot = calls[at()];
            callIn -= dt;
            if (spot && within(spot.area, you) && callIn <= 0) {
                callIn = AGAIN;
                say(forks[at()].call, spot.from);
            }
            const way = (Object.keys(ways) as Way[]).find((name) =>
                within(ways[name], you),
            );
            if (way === last) return;
            last = way;
            if (!way) return;
            const fork = at();
            turn(way);
            if (at() !== fork) callIn = 0;
            else if (forks[fork]?.wrong.includes(way))
                callIn = Math.min(callIn, 1);
        },
    };
}
