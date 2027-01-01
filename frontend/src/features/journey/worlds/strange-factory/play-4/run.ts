/** Chapter 4, frame by frame: sheets on the floor, three belts, and a printer that is sad. */
import type { Input } from '@/features/town/engine/player';
import type { Line } from '../../../data/types';
import type { Run, Target } from '../../../street/chapter';
import {
    lookAt,
    person,
    stand,
    turnTo,
    walkTo,
} from '../../../street/engine/person';
import { createWalker } from '../../../street/engine/walker';
import { away, within } from '../../../street/logic/spot';
import { t } from '../kit/ask';
import { createDesk, type DeskEvent } from '../kit/desk';
import type { Mood } from '../kit/reword';
import { INSIDE } from '../place/parts';
import { createChase } from './chase';
import {
    briefs,
    calls,
    forks,
    hitWhy,
    nudges,
    quest,
    said,
    talks,
    type Side,
} from './data';
import {
    BEGIN,
    BELT_Y,
    CORNER,
    CROWD,
    GAPS,
    LANES,
    LAST_Z,
    map,
    roomZ,
    RUN_Z,
    wayOf,
    YOU,
} from './map';
import * as rules from './state';

export type Event = DeskEvent | { type: 'hit' };
export type TrailRun = ReturnType<typeof createRun>;
type Near = Target & { kind: 'printer' };

const BRIGHT = {
    mood: { ...INSIDE, ambientPower: 0.9, sunPower: 0.6, sky: '#3a2260' },
};
const HIDDEN = new Set(calls.map(({ line }) => line.en));
const CALLERS = ['thoa', 'vinh', 'bolt', 'cuc'] as const;

export function createRun(
    start: rules.State,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    let game: rules.State = { ...start, missed: { ...start.missed } };
    const desk = createDesk(emit, game.missed);
    const printer = person(
        game.step === 'trail' ? { x: 8, z: LAST_Z - 2.2, face: 0.2 } : CORNER,
    );
    /** They run along on the left, each for their own call. */
    const runner = person({ x: 30.2, z: 1.4, face: Math.PI });
    const crowd = {
        thoa: person(CROWD.thoa),
        vinh: person(CROWD.vinh),
        cuc: person(CROWD.cuc),
        bolt: person(CROWD.bolt),
    };
    /** The way that goes nowhere, while you are in it. */
    let lost: number | undefined;
    let speaks: string | undefined;
    /** At the end everything lights up. */
    let finale = false;
    let gives = game.step === 'done';

    function change(to: Partial<rules.State>) {
        game = { ...game, ...to };
        emit({ type: 'mission' });
        emit({ type: 'desk' });
    }
    const effect = (name: string, at: { x: number; z: number } = walk.you) =>
        emit({ type: 'effect', name, at });

    const walk = createWalker<Near>(map, emit, {
        at:
            game.step === 'trail'
                ? game.forks
                    ? {
                          x: GAPS[forks[game.forks - 1].way],
                          z: roomZ(game.forks) + 0.6,
                      }
                    : BEGIN
                : game.step === 'chase'
                  ? { x: LANES[2], z: RUN_Z }
                  : YOU,
        solids: () =>
            game.step === 'talk'
                ? [[printer.x - 0.6, printer.x + 0.6, -7, printer.z + 0.6, 1]]
                : [],
        *targets() {
            if (desk.busy || desk.cued || finale || game.step !== 'talk')
                return;
            yield {
                kind: 'printer',
                x: printer.x,
                z: printer.z + 1.1,
                y: 1.9,
                tells: true,
                word: t('Listen to it', 'Nghe nó nói'),
            };
        },
        act() {
            if (!desk.busy && !desk.cued) listen();
        },
    });
    const { you } = walk;
    you.face = Math.PI;

    /* The trail */

    function trail() {
        const i = game.forks;
        if (i === forks.length) {
            if (you.z < LAST_Z) begin();
            return;
        }
        const { way, same, why, other, left, right } = forks[i];
        const wrong: Side = way === 'left' ? 'right' : 'left';
        if (within(wayOf(i, way), you)) {
            lost = undefined;
            effect('flutter');
            desk.judge(true, why, {
                text: { en: way === 'left' ? left : right, vi: same },
                aside: way === 'left',
                face: { who: 'reword', pose: 'smirk' },
            });
            change({ forks: i + 1 });
        } else if (within(wayOf(i, wrong), you)) {
            if (lost === i) return;
            lost = i;
            effect('bump');
            game.missed[`fork-${i}`] = (game.missed[`fork-${i}`] ?? 0) + 1;
            desk.judge(false, other, {
                text: { en: wrong === 'left' ? left : right, vi: '' },
                aside: wrong === 'left',
                face: { who: 'bolt', pose: 'wary' },
            });
        } else if (you.z > wayOf(i, wrong)[3] + 1.6) lost = undefined;
    }

    /* The chase */

    const chase = createChase(
        game.calls,
        {
            calls(i) {
                const { line } = calls[i];
                speaks = CALLERS[i];
                desk.clear();
                desk.say([line]);
                emit({ type: 'desk' });
            },
            passes(i, right) {
                const { line, why, wrong } = calls[i];
                effect(
                    right ? 'whoosh' : ['slam', 'bump', 'burst', 'slide'][i],
                );
                if (!right) {
                    game.missed[`call-${i}`] =
                        (game.missed[`call-${i}`] ?? 0) + 1;
                    emit({ type: 'hit' });
                }
                desk.judge(right, right ? why : wrong, {
                    text: { en: line.en, vi: line.vi },
                    aside: chase.lane < 2,
                    face: {
                        who: line.who,
                        pose: {
                            thoa: right ? 'happy' : 'busy',
                            vinh: right ? 'happy' : 'worried',
                            bolt: right ? 'happy' : 'cross',
                            cuc: right ? 'proud' : 'surprised',
                        }[CALLERS[i]] as 'happy',
                    },
                });
                if (right) change({ calls: i + 1 });
            },
            hits() {
                effect('bump');
                emit({ type: 'hit' });
                if (game.missed.box) return;
                // Once is enough
                game.missed.box = 1;
                desk.judge(false, hitWhy);
            },
            coughs: () => effect('cough'),
            hops: () => effect('whoosh'),
            over: corner,
        },
        random,
    );
    function begin() {
        change({ step: 'chase' });
        desk.show(briefs.chase, () => {
            emit({ type: 'cut' });
            walk.put({ x: LANES[2], z: RUN_Z }, Math.PI);
        });
    }
    function run(keys: Input, dt: number) {
        walk.step({ ...keys, x: 0, z: 0, use: false }, dt);
        if (!desk.reads) chase.step(keys, you.air, dt);
        const { x, speed, dizzy, gap, coughs, phase } = chase;
        you.x = x;
        you.z = RUN_Z + (dizzy ? 0.35 : 0);
        const near = Math.abs(x - LANES[chase.lane]) < 1.1;
        const high = chase.lane === 0 || chase.lane === 4 ? 0 : BELT_Y;
        if (near) you.y += (high - you.y) * Math.min(1, dt * 12);
        you.face = dizzy ? you.face + 11 * dt : Math.PI;
        you.speed = dizzy ? 1 : 4.5;
        you.stride += (dizzy ? 1.5 : 4.7) * dt * 4.6;
        you.pace = dizzy ? 0.3 : 1;
        // The little printer, on the belt in the middle and around
        const t0 = walk.clock;
        const to = LANES[2] + Math.sin(t0 * 0.8) * 2.6;
        printer.x += (to - printer.x) * Math.min(1, dt * 2);
        printer.z = RUN_Z - gap;
        printer.y = BELT_Y;
        printer.face = coughs || phase === 'caught' ? 0 : Math.PI;
        printer.pace = coughs ? 0.4 : 1;
        printer.stride += speed * dt * 4;
        runner.stride += 5 * dt * 3.4;
        runner.pace = 1;
        runner.run = true;
    }

    /* The corner */

    function corner() {
        change({ step: 'talk' });
        desk.show(briefs.talk, () => {
            emit({ type: 'cut' });
            walk.put(YOU, YOU.face);
            Object.assign(printer, CORNER, { y: 0, pace: 0 });
            desk.say([said.way]);
        });
    }
    function listen() {
        const ask = talks[game.talks];
        desk.say([ask.says]);
        desk.open(ask, () => {
            effect('print', printer);
            const n = game.talks + 1;
            change({ talks: n });
            if (n === talks.length) end();
        });
    }
    function end() {
        gives = true;
        effect('fanfare');
        desk.say([said.here, said.labels]);
        desk.after(() => {
            finale = true;
            effect('lights');
            effect('honk', printer);
            desk.say([said.come]);
            emit({ type: 'desk' });
            desk.after(() => {
                change({ step: 'done' });
                emit({ type: 'over' });
            }, 2);
        }, 1);
    }
    function pack(dt: number) {
        // One step nearer for every thing that you understand
        const z = CORNER.z + game.talks * 1.15;
        if (Math.abs(printer.z - z) > 0.05)
            walkTo(printer, { x: CORNER.x, z }, 1.2, dt);
        else {
            lookAt(printer, you, dt);
            stand(printer, dt);
        }
        for (const each of Object.values(crowd))
            lookAt(each, printer, dt, Math.PI);
    }

    if (game.step === 'trail' && !game.forks) desk.show(briefs.trail);
    if (game.step === 'chase') desk.show(briefs.chase);
    if (game.step === 'talk') {
        printer.z = CORNER.z + game.talks * 1.15;
        if (!game.talks) desk.show(briefs.talk, () => desk.say([said.way]));
        if (game.talks === talks.length) desk.after(end);
    }

    return {
        walk,
        you,
        desk,
        chase,
        printer,
        crowd,
        get game() {
            return game;
        },
        get lost() {
            return lost;
        },
        /** Who calls, and runs along. */
        get caller() {
            return game.step === 'chase' && chase.phase === 'call'
                ? speaks
                : undefined;
        },
        runner,
        get finale() {
            return finale;
        },
        get holdsOrder() {
            return !gives;
        },
        get mood(): Mood {
            if (game.step !== 'talk') return 'smirk';
            if (finale) return 'smirk';
            const verdict = desk.verdict;
            if (verdict && !verdict.right) return 'confused';
            return game.talks || verdict?.right ? 'happy' : 'confused';
        },
        timed(on: boolean) {
            desk.timed(on);
            chase.slow(!on);
        },
        talks: (on: boolean) => desk.talk(on),
        step(keys: Input, dt: number) {
            const time = Math.min(dt, 0.05);
            if (game.step !== 'done') game.time += time;
            if (game.step === 'chase' && !desk.brief) run(keys, time);
            else {
                walk.step(
                    desk.busy || desk.cued || finale || game.step === 'chase'
                        ? { ...keys, x: 0, z: 0, jump: false, use: false }
                        : keys,
                    dt,
                );
                if (game.step === 'trail') {
                    if (!desk.reads) trail();
                } else if (game.step !== 'chase') pack(time);
            }
            turnTo(runner, Math.PI, 8, time);
            desk.step(time);
            walk.look();
        },
        get goal() {
            const { step, forks: n, talks: m } = game;
            if (step === 'trail')
                return n === forks.length
                    ? t('There it is! Go on', 'Nó kia rồi! Đi tiếp')
                    : t(
                          `Follow the sheet that means the same as the order · ${n}/3`,
                          `Đi theo tờ giấy giữ đúng ý của đơn hàng · ${n}/3`,
                      );
            if (step === 'chase')
                return t('After the little printer!', 'Đuổi theo xe in!');
            if (step === 'talk')
                return t(
                    `Say what it means in other words · ${m}/3`,
                    `Nói lại đúng ý nó để lấy tờ đơn · ${m}/3`,
                );
        },
        quest,
        get mark() {
            if (desk.busy || desk.cued || finale) return;
            if (game.step === 'trail' && game.forks === forks.length)
                return { x: 8, y: 1.4, z: LAST_Z - 0.6 };
            if (game.step === 'talk')
                return { x: printer.x, y: 2, z: printer.z };
        },
        get busy() {
            return desk.busy || desk.cued || finale || game.step === 'chase';
        },
        get done() {
            return game.step === 'done';
        },
        get isNew() {
            return game.step === 'trail' && !game.forks;
        },
        get shot(): Run['shot'] {
            const { step, forks: i } = game;
            if (step === 'trail') {
                if (i === forks.length) return { zoom: 1.1 };
                // Straight on, so that left is left
                const z = Math.min(roomZ(i) + 1, you.z + 0.6);
                return {
                    still: {
                        from: { x: 8, y: 8.4, z: z + 7.4 },
                        at: { x: 8, y: 0.3, z: z - 3.4 },
                    },
                };
            }
            if (step === 'chase')
                return {
                    still: {
                        from: { x: LANES[2], y: 5.6, z: RUN_Z + 7.6 },
                        at: { x: LANES[2], y: 1.5, z: RUN_Z - 4.4 },
                    },
                };
            if (desk.ask || desk.reads || gives) {
                // From the side: both of them, and nobody in front
                const z = printer.z + 0.9;
                return {
                    still: {
                        from: { x: 70.6, y: 3.4, z: z + 4.6 },
                        at: { x: 67.2, y: finale ? 1 : 0.5, z },
                    },
                };
            }
            return {
                still: {
                    from: { x: 67, y: 4.4, z: 7.4 },
                    at: { x: 67, y: 0.7, z: -1.4 },
                },
            };
        },
        get pose() {
            return gives ? { shows: printer } : {};
        },
        get sky() {
            return finale ? BRIGHT : undefined;
        },
        get tune() {
            if (game.step === 'chase') return desk.brief ? undefined : 'rush';
            return finale ? 'grand' : undefined;
        },
        nudge(): Line | undefined {
            if (game.step === 'trail') return nudges.trail;
        },
        hidesMeaning: (line: Line) => HIDDEN.has(line.en),
        save: () => rules.store.save(game),
        probe: () => ({
            step: game.step,
            game,
            lost,
            phase: chase.phase,
            call: chase.call,
            lane: chase.lane,
            left: chase.left,
            gap: chase.gap,
            crates: chase.crates,
            finale,
            ask: desk.ask?.id,
            reads: desk.reads,
            cued: desk.cued,
            far: away(you, printer),
        }),
    };
}
