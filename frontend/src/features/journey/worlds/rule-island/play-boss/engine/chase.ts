/** Round 3: he runs down the tower with his biggest horn, and your friends call from the windows. */
import type { Text } from '../../../../data/types';
import type { Input } from '@/features/town/engine/player';
import { walkTo, type Person } from '../../../../street/engine/person';
import type { Walker } from '../../../../street/engine/walker';
import { away, within, type Spot } from '../../../../street/logic/spot';
import { count, type Desk, type DeskEvent } from '../../place/desk';
import { UP } from '../../place/tower';
import {
    BELOW,
    BROKEN,
    COINS,
    HIS_END,
    LANDED,
    map,
    PAST_COINS,
    POTS,
    RAIL,
    ROPE,
} from '../data/map';
import { calls, chased, type CallId } from '../data/talk';
import type { Game } from '../logic/game';
import type { Near } from './arena';

type Rules = {
    game: () => Game;
    change: (to: Partial<Game>) => void;
    desk: Desk;
    walk: Walker;
    emit: (event: DeskEvent) => void;
    noise: Person;
    /** He is on the pier, and you too. */
    done: () => void;
};
/** From where each call is heard. */
const FROM: Record<CallId, number> = { slide: 99, rope: 56.6, coins: 42 };
const ORDER: readonly CallId[] = ['slide', 'rope', 'coins'];
/** Metres a second down the rail, and seconds on the rope. */
const SLIDE = 7.6;
const DROPS = 1;
/** They call again when you stand still so long. */
const AGAIN = 1.2;

export function createChase({
    game,
    change,
    desk,
    walk,
    emit,
    noise,
    done,
}: Rules) {
    const { you } = walk;
    const effect = (name: string, at: Spot = you) =>
        emit({ type: 'effect', name, at });
    let now: CallId | undefined;
    const wrong = new Set<CallId>();
    let slow = { pace: 1, left: 0 };
    let slides = false;
    let drops = 0;
    let waits = 0;
    let broken = false;
    const picked = new Set<number>();

    const ground = (x: number, z: number) => map.place.groundAt(x, z);
    function settle(id: CallId, right: boolean) {
        if (game().passed.includes(id)) return;
        desk.reveal(id);
        const text: Text = chased[id][right ? 'right' : 'wrong'];
        desk.why(right ? 'right' : 'wrong', text);
        emit({ type: 'answer', right });
        if (!right) wrong.add(id);
        change({
            passed: [...game().passed, id],
            missed: right ? game().missed : count(game().missed, `call ${id}`),
        });
    }
    const open = (id: CallId) => now === id && !game().passed.includes(id);

    return {
        get slides() {
            return slides;
        },
        get drops() {
            return drops > 0;
        },
        get broken() {
            return broken;
        },
        picked,
        get now() {
            return now;
        },
        /** Where you begin, or go on after a reload. */
        place(): Spot {
            return [
                { x: 69, z: 1 },
                { x: 56.9, z: 0 },
                { x: 41.4, z: 0 },
                { x: 33, z: 0 },
            ][game().passed.length];
        },
        /** He has a head start. */
        begin() {
            now = undefined;
            const x = you.x - 5;
            Object.assign(noise, {
                x,
                z: 0,
                y: ground(x, 0),
                face: -Math.PI / 2,
                air: 0,
            });
        },
        *targets(): Generator<Near> {
            if (slides || drops > 0) return;
            if (open('slide'))
                yield {
                    kind: 'rail',
                    i: 0,
                    ...RAIL,
                    y: 4 * UP + 1.2,
                    tells: true,
                    word: {
                        en: 'Slide down the rail',
                        vi: 'Trượt lan can xuống',
                    },
                };
            if (open('rope'))
                yield {
                    kind: 'down',
                    i: 0,
                    ...ROPE,
                    y: 3 * UP + 1.5,
                    tells: true,
                    word: { en: 'Down the rope', vi: 'Bám dây tuột xuống' },
                };
            if (now === 'coins' && you.x > PAST_COINS)
                for (const [i, at] of COINS.entries())
                    if (!picked.has(i))
                        yield {
                            kind: 'coin',
                            i,
                            id: `${i}`,
                            ...at,
                            y: 2 * UP + 0.5,
                            tells: true,
                            word: { en: 'Pick it up', vi: 'Nhặt lên' },
                        };
        },
        act({ kind, i }: Near) {
            if (kind === 'rail') {
                slides = true;
                effect('whoosh');
                settle('slide', true);
            } else if (kind === 'down') {
                drops = DROPS;
                effect('whoosh');
                settle('rope', true);
            } else if (kind === 'coin') {
                picked.add(i);
                effect('clack');
                slow = { pace: 0.05, left: 1.4 };
                settle('coins', false);
            }
        },
        /** The pace you have, or nothing while you cannot walk. */
        pace: () =>
            slides || drops > 0 ? undefined : slow.left > 0 ? slow.pace : 1,
        step(_keys: Input, dt: number) {
            slow.left = Math.max(0, slow.left - dt);
            if (slides) {
                you.x -= SLIDE * dt;
                // In the middle of the doorway at the bottom, or its edge would hold you.
                you.z += (-0.5 - you.z) * Math.min(1, dt * 10);
                you.face = -Math.PI / 2;
                you.y = ground(you.x, 0) + 0.55;
                if (you.x < LANDED.x) {
                    slides = false;
                    walk.put(LANDED, -Math.PI / 2);
                }
            }
            if (drops > 0) {
                drops -= dt;
                if (drops <= 0) {
                    emit({ type: 'cut' });
                    walk.put(BELOW, -Math.PI / 2);
                }
            }
            for (const id of ORDER)
                if (
                    !game().passed.includes(id) &&
                    now !== id &&
                    you.x < FROM[id] &&
                    ORDER.indexOf(id) === game().passed.length
                ) {
                    now = id;
                    waits = 0;
                    desk.hear(calls[id]);
                }
            if (!slides && open('slide') && you.x < BROKEN) {
                broken = true;
                effect('burst');
                slow = { pace: 0.12, left: 2.4 };
                settle('slide', false);
            }
            if (within(POTS, you)) {
                if (open('rope')) {
                    effect('clang');
                    settle('rope', false);
                }
                if (slow.left <= 0) {
                    slow = { pace: 0.4, left: 0.4 };
                    if (you.speed > 0.4) effect('clang');
                }
            }
            if (open('coins') && you.x < PAST_COINS) settle('coins', true);
            // Somebody who stands there has not understood: they call again.
            const asks = now && !game().passed.includes(now);
            waits =
                asks &&
                you.speed < 0.25 &&
                !desk.talking &&
                !slides &&
                drops <= 0
                    ? waits + dt
                    : 0;
            if (waits > AGAIN) {
                waits = -3;
                desk.again();
            }

            // He is never far, and never in your hands.
            const to = {
                x: Math.max(HIS_END.x, you.x - 5.5),
                z: HIS_END.z * Number(you.x < 0),
            };
            if (away(noise, to) > 0.2 && noise.x > to.x)
                walkTo(noise, to, 6.2, dt);
            else noise.pace *= 0.8;
            noise.y = ground(noise.x, noise.z);
            if (you.x < -9.6 && noise.x < HIS_END.x + 1.5) {
                desk.hush();
                done();
            }
        },
    };
}
export type Chase = ReturnType<typeof createChase>;
