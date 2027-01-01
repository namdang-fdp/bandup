/** Behind the stage: two lamps look for you, and the Fox says where he will look next. */
import { away } from '../../logic/spot';
import { behind, HORNS, INSIDE, OPEN, ROWS, SECRET, WAY_IN } from '../data/map';
import { looksBehind, said } from '../data/talk';
import * as rules from '../logic/boss';
import { guard, hiddenIn, isLit, quiet, search, sweep } from '../logic/lights';
import { STILL, type Keys, type Part, type Stagehand } from './part';

/** Seconds you stand in the light before it is dark again. */
const CAUGHT = 1.9;
/** Found so often: after that the way out is not guarded any more. */
const MERCY = 5;
/** Metres a second that a lamp can move over the floor. */
const QUICK = 7;

export function createSneak(
    hand: Stagehand,
    /** You stand on the stage. */
    arrived: () => void,
): Part & {
    readonly lamps: readonly { x: number; z: number }[];
    readonly caught: boolean;
    readonly hidden: boolean;
    /** Where he looks, if he does. */
    readonly search: ReturnType<typeof quiet>;
    begin: () => void;
} {
    const { walk } = hand;
    const { you } = walk;
    let time = 0;
    let caught = 0;
    let now = quiet(-1);
    let toldSecret = false;
    const lamps = OPEN.slice(0, 2).map((spot) => ({ ...spot }));
    /** The horn on the wall that is nearest. */
    const horn = () =>
        HORNS.reduce((best, next) =>
            away(next, you) < away(best, you) ? next : best,
        );

    /** The row you are hidden in, and the place in it. */
    function place() {
        for (const [row, hides] of ROWS.entries()) {
            const at = hiddenIn(hides, you);
            if (at !== undefined) return { row, at };
        }
    }
    function back() {
        const row = ROWS[hand.game.hide - 1];
        const spot = row
            ? row
                  .map(behind)
                  .reduce((best, next) =>
                      away(next, you) < away(best, you) ? next : best,
                  )
            : INSIDE;
        hand.emit({ type: 'cut' });
        walk.put(spot, Math.PI / 2);
        now = quiet(now.row);
    }
    function look(yours: ReturnType<typeof place>, dt: number) {
        const pair = yours && ROWS[yours.row].length > 1;
        if (pair && yours.row !== now.row && now.phase === 'still')
            now = quiet(yours.row);
        // He keeps his word, also when you are not there any more.
        const row = ROWS[now.row];
        if (!row) return;
        const result = search(
            now,
            pair && yours.row === now.row ? yours.at : undefined,
            dt,
            hand.random,
        );
        now = result.search;
        const { id } = row[now.at];
        if (result.event === 'warn' && id !== 'boxes')
            hand.say([looksBehind[id]], horn());
        if (result.event === 'looks') hand.effect('lamp');
        if (result.event === 'over') hand.say([said.empty], horn());
    }
    function moveLamps(dt: number) {
        const first = hand.game.hide >= 2 ? 1 : 0;
        // The one that comes to look is the one on this side of you.
        const busy =
            now.phase === 'looks' || (now.phase === 'warn' && now.left < 0.35);
        // Out of a row of two you get only while one of them is busy somewhere else.
        const { hide, seen } = hand.game;
        const row = ROWS[hide - 1];
        const guards =
            !busy &&
            seen < MERCY &&
            row?.length === 2 &&
            you.x < row[0].box[1] + 0.3;
        lamps.forEach((lamp, i) => {
            const to =
                busy && i === 0
                    ? behind(ROWS[now.row][now.at])
                    : guards
                      ? guard(OPEN[hide - 1], time, i)
                      : sweep(OPEN[first + i], time + i * 2.3);
            const far = away(lamp, to);
            const k = far
                ? Math.min(1, (QUICK * (busy ? 2 : 1) * dt) / far)
                : 0;
            lamp.x += (to.x - lamp.x) * k;
            lamp.z += (to.z - lamp.z) * k;
        });
    }

    return {
        lamps,
        get caught() {
            return caught > 0;
        },
        get hidden() {
            return !!place();
        },
        get search() {
            return now;
        },
        begin() {
            hand.say([said.lights], horn());
        },
        targets: () => [],
        act: () => {},
        solids: () => [],
        step(keys: Keys, dt: number) {
            // Slower for somebody who was found often
            time += dt * Math.max(0.55, 1 - hand.game.seen * 0.07);
            if (caught > 0) {
                walk.step(STILL, dt);
                caught -= dt;
                if (caught <= 0) back();
                return;
            }
            walk.step(keys, dt);
            const yours = place();
            if (yours) hand.change(rules.reach(hand.game, yours.row + 1));
            look(yours, dt);
            moveLamps(dt);
            if (!toldSecret && away(you, SECRET) < 2.9) {
                toldSecret = true;
                hand.say([said.place]);
            }
            const shown =
                now.phase === 'looks' &&
                yours?.row === now.row &&
                yours.at === now.at;
            if (lamps.some((lamp) => isLit(you, lamp, !!yours && !shown))) {
                caught = CAUGHT;
                hand.change(rules.found(hand.game));
                hand.effect('horn');
                hand.say([said.caught], horn());
                return;
            }
            if (you.x > WAY_IN[0]) {
                hand.change(rules.goIn(hand.game));
                arrived();
            }
        },
    };
}
