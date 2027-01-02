/** The boss while it runs: three rounds in the storm, the report, and what comes after it. Draws nothing. */
import type { Box } from '@/features/town/engine/walk';
import type { Line } from '../../../../data/types';
import type { Point, Run, Shot, Target } from '../../../../street/chapter';
import { person, turnTo } from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { HELP_AFTER } from '../../../../street/logic/sentence';
import { angle, away, within, type Spot } from '../../../../street/logic/spot';
import {
    bodies,
    createReasons,
    createTeller,
    faceTo,
    glide,
    lookFrom,
    STILL,
    type Emit,
    type Keys,
} from '../../kit/stage';
import { CLOCK, RINGS } from '../../place/tower';
import {
    areaOf,
    CALM,
    map,
    MAST_AT,
    NGAN,
    PIECE_AT,
    SEAT,
    SHEET,
    SHEETS,
    SLAB,
    slabAt,
    STARTS,
} from '../data/map';
import {
    asks,
    facts,
    fair,
    goals,
    practice,
    quests,
    reasons as why,
    report,
    RIGHT_FACTS,
    rounds,
    said,
    slots,
    steps,
    titles,
    words,
} from '../data/talk';
import { PIECES, SHIELDS, store, type Game } from '../logic/game';
import { createPlanes } from './planes';

export type Near = Target & { kind: 'paper' | 'mast' | 'piece'; i?: number };
/** What the game waits for. */
export type Phase =
    /** The card of a round, until Enter. */
    | 'card'
    /** The question is read aloud. */
    | 'ask'
    | 'play'
    /** Time to read why. */
    | 'rest'
    /** You fall from the bridge. */
    | 'fall'
    /** Wrapped up in paper. */
    | 'lost'
    | 'drill'
    /** Round 4: nothing hurries you. */
    | 'build'
    | 'end';

/** Seconds for one answer in rounds 1 and 2, and for all of round 3. */
export const LIMITS = [15, 15, 45] as const;
/** So long you have to stand on a sheet. */
export const STAND = 1.5;
/** Seconds between two planes, by round. */
const PLANES = [6.5, 10, 8] as const;
/** After a hit nothing hurts for a while. */
const SAFE = 2.5;
const FALL = 0.9;
const REST = 3.6;
/** The clock strikes nine, once in so many seconds. */
const STRIKE = 0.62;
/** The steps after the report. */
export const END = {
    read: 0,
    peace: 1,
    thu: 2,
    clock: 3,
    piece: 4,
    old: 5,
    ticket: 6,
    late: 7,
} as const;
const SPEAKER: Point = { x: 0, z: 0.9, y: 4.7 };

export function createRun(saved: Game, emit: Emit) {
    const game: Game = {
        ...saved,
        tried: [...saved.tried],
        got: [...saved.got],
        gone: [...saved.gone],
        missed: { ...saved.missed },
    };
    const teller = createTeller(emit);
    const reasons = createReasons(emit);
    const planes = createPlanes();
    const change = () => emit({ type: 'change' });
    const keep = () => emit({ type: 'mission' });
    const effect = (name: string, at: Spot = walk.you) =>
        emit({ type: 'effect', name, at });

    let phase: Phase = 'card';
    let phaseTime = 0;
    let timed = true;
    let left: number | undefined;
    let nextPlane = 4;
    let safe = 0;
    /** Seconds since a plane hit you. */
    let hurt = 9;
    let wasHit = false;
    /** Which sheet you stand on, and for how long. */
    let on: { i: number; time: number } | undefined;
    /** Where the slab lies that holds you. */
    let slab: Spot = STARTS[1];
    /** Slabs that fold up, or that you have left behind. */
    let folded: { at: Spot; time: number }[] = [];
    let wind = 0;
    let sorting = false;
    let duck = false;
    /** The line of the report that is being read. */
    let reading = -1;
    let endTime = 0;
    let strikes = 0;
    /** Seconds until the next stroke. */
    let stroke = 0;
    let pieces = 0;
    let won = 9;

    const it = person({ x: 0, z: -9, face: 0 });
    const ngan = person(NGAN);

    const fights = () => game.round <= 3;
    const turns = () => [asks.length, steps.length, 1][game.round - 1];
    const key = () => `${game.round}-${game.turn}`;
    function to(next: Phase) {
        phase = next;
        phaseTime = 0;
        change();
    }
    const miss = (id = key()) => {
        game.missed[id] = (game.missed[id] ?? 0) + 1;
        if (game.missed[id] >= HELP_AFTER)
            emit({ type: 'help', page: Math.min(2, game.round - 1) });
    };

    const rings = () =>
        game.round === 5
            ? 4
            : game.round - 1 + Number(fights() && game.turn === turns());

    /* A round */

    /** Puts everything where this round starts, or goes on. */
    function set() {
        planes.clear();
        on = undefined;
        folded = [];
        left = undefined;
        slab = STARTS[1];
        if (game.round === 2)
            for (const step of steps.slice(0, game.turn))
                slab = slabAt(
                    slab,
                    step.words.findIndex(({ right }) => right),
                );
        const at = STARTS[game.round - 1];
        walk.put(game.round === 2 ? slab : at, at.face);
    }
    /** The question of this turn. */
    function ask() {
        on = undefined;
        nextPlane = game.turn || game.round > 1 ? 4 : 99;
        if (game.round === 2) {
            left = LIMITS[1];
            return to('play');
        }
        const line = game.round === 1 ? asks[game.turn].ask : fair;
        effect('fizz', SPEAKER);
        teller.say(
            [line],
            () => {
                left = LIMITS[game.round - 1];
                to('play');
            },
            SPEAKER,
        );
        to('ask');
    }
    /** Time to read, and then the next question, or the next round. */
    function rest() {
        planes.clear();
        left = undefined;
        to('rest');
    }
    function next() {
        if (game.turn < turns()) return ask();
        game.round++;
        game.turn = 0;
        game.tried = [];
        emit({ type: 'blink' });
        set();
        if (fights()) to('card');
        else meet();
        keep();
    }
    function right(reason: Parameters<typeof reasons.show>[0]) {
        reasons.show({ ...reason, right: true });
        emit({ type: 'help' });
        game.turn++;
        game.tried = [];
        if (game.turn === turns()) {
            won = 0;
            effect('power', SPEAKER);
        }
        keep();
        rest();
    }
    /** A shield is gone. True when it was the last one. */
    function hit() {
        game.shields--;
        hurt = 0;
        safe = SAFE;
        effect('hit');
        if (game.shields > 0) {
            keep();
            return false;
        }
        planes.clear();
        left = undefined;
        on = undefined;
        game.drill = 0;
        if (game.round === 2) walk.put(slab, 0);
        effect('fold');
        keep();
        to('lost');
        teller.pause(1.4, () => teller.say([said.lost], () => to('drill')));
        return true;
    }
    function wrong(
        text: (typeof why)['late'],
        title?: (typeof titles)['late'],
    ) {
        reasons.show({ right: false, text, title });
        miss();
        return hit();
    }

    /* Round 1 */

    function stand(dt: number) {
        const { you } = walk;
        const i = SHEETS.findIndex(
            (at, n) =>
                !game.tried.includes(n) && within(areaOf(at, SHEET), you),
        );
        if (i < 0) on = undefined;
        else if (on?.i !== i) on = { i, time: 0 };
        else if (you.air === 0) on.time += dt;
        if (!on || on.time < STAND) return;
        const sheet = asks[game.turn].sheets[on.i];
        on = undefined;
        if ('right' in sheet)
            return right({
                right: true,
                title: asks[game.turn].ask,
                line: { who: 'bu', en: sheet.en, vi: sheet.vi },
                text: sheet.why,
            });
        game.tried.push(i);
        effect('plane', SHEETS[i]);
        left = LIMITS[0];
        wrong(sheet.why);
    }

    /* Round 2 */

    const options = () =>
        game.round === 2 && phase !== 'card' && phase !== 'rest'
            ? (steps[game.turn]?.words ?? []).map((word, i) => ({
                  ...word,
                  i,
                  at: slabAt(slab, i),
                  there: !game.tried.includes(i),
              }))
            : [];
    const over = (at: Spot, { x, z }: Spot, more = 0.26) =>
        within(areaOf(at, { w: SLAB.w + more * 2, d: SLAB.d + more * 2 }), {
            x,
            z,
        });
    function land() {
        const { you } = walk;
        if (you.air > 0 || over(slab, you)) return;
        const found = options().find(({ at, there }) => there && over(at, you));
        if (!found) return fall();
        folded.push({ at: found.right ? slab : found.at, time: 0 });
        if (!found.right) {
            game.tried.push(found.i);
            effect('fold', found.at);
            fall();
            left = LIMITS[1];
            wrong(found.why);
            return;
        }
        for (const other of options())
            if (other.there && other !== found && other.i !== found.i)
                folded.push({ at: other.at, time: 0 });
        slab = found.at;
        effect('bulb');
        const { full } = steps[game.turn];
        right({
            right: true,
            line: { who: 'bu', ...full },
            text: found.why,
        });
    }
    function fall() {
        to('fall');
        effect('back');
    }
    /** Nobody runs off the edge of a slab. You have to jump. */
    function edges(): Box[] {
        if (game.round !== 2 || walk.you.air > 0.2) return [];
        const [x0, x1, z0, z1] = areaOf(slab, {
            w: SLAB.w + 0.24,
            d: SLAB.d + 0.24,
        });
        return [
            [x0 - 0.1, x0, z0, z1, 0.3],
            [x1, x1 + 0.1, z0, z1, 0.3],
            [x0, x1, z0 - 0.1, z0, 0.3],
            [x0, x1, z1, z1 + 0.1, 0.3],
        ];
    }

    /* Round 3 */

    function paperAt(i: number): Point {
        const a = wind * 0.2 + (i * Math.PI * 2) / facts.length;
        const r = 5.4 + Math.sin(wind * 0.5 + i * 2.1) * 1.1;
        return {
            x: Math.sin(a) * r * 1.15,
            z: Math.cos(a) * r * 0.85 + 1.5,
            y: 1.2 + Math.sin(wind * 1.6 + i) * 0.2,
        };
    }
    function grab(i: number) {
        const fact = facts[i];
        effect('paper');
        if (!fact.right) {
            game.gone.push(i);
            effect('growl');
            wrong(fact.why);
            return;
        }
        game.got.push(i);
        const reason = {
            right: true,
            line: { who: 'bu' as const, en: fact.en, vi: fact.vi },
            text: fact.why,
        };
        if (game.got.length === RIGHT_FACTS) return right(reason);
        reasons.show(reason);
        keep();
    }

    /* Round 4 */

    function meet() {
        to('build');
        teller.say([said.build]);
    }
    function paste(i: number) {
        if (!sorting || game.tried.includes(i)) return;
        const strip = slots[game.turn].strips[i];
        effect('paper', MAST_AT);
        if (!strip.right) {
            game.tried.push(i);
            reasons.show({ right: false, text: strip.why });
            miss();
            return keep();
        }
        reasons.show({
            right: true,
            line: { who: 'bu', en: strip.en, vi: strip.vi ?? '' },
            text: strip.why,
        });
        emit({ type: 'help' });
        effect('bulb', MAST_AT);
        game.turn++;
        game.tried = [];
        if (game.turn === 2) {
            duck = true;
            teller.say([said.duck], () => {
                duck = false;
                change();
            });
        }
        if (game.turn < slots.length) return keep();
        sorting = false;
        won = 0;
        effect('power', SPEAKER);
        game.round = 5;
        finish(END.read, 3);
    }

    /* After it */

    function finish(step: number, wait = 0.6) {
        game.end = step;
        endTime = 0;
        keep();
        to('end');
        const at = STARTS[4];
        if (step <= END.clock && away(walk.you, at) > 0.1)
            walk.put(at, at.face);
        teller.pause(wait, () => {
            if (step === END.read) read(0);
            if (step === END.peace)
                teller.say(said.peace, () => finish(END.thu));
            if (step === END.thu) {
                effect('ding');
                const { you } = walk;
                teller.say([said.thu], () => finish(END.clock, 1.2), {
                    x: you.x,
                    z: you.z,
                    y: 1.5,
                });
            }
            if (step === END.clock) {
                strikes = 1;
                stroke = STRIKE;
                effect('strike', MAST_AT);
            }
            if (step === END.old)
                teller.say([said.old], () => {
                    reasons.show({
                        right: true,
                        title: titles.old,
                        line: said.old,
                        text: said.me,
                    });
                    teller.say([said.me], () => finish(END.ticket));
                });
            if (step === END.late)
                teller.say([said.late], () =>
                    teller.pause(1.4, () => {
                        game.done = true;
                        keep();
                        emit({ type: 'over' });
                    }),
                );
        });
        if (strikes && step !== END.clock) strikes = 0;
    }
    function read(i: number) {
        reading = i;
        change();
        if (i === report.length) {
            reading = -1;
            return finish(END.peace);
        }
        teller.say([report[i]], () => read(i + 1));
    }
    /** One stroke after the other, and then the clock springs open. */
    function strike(dt: number) {
        stroke -= dt;
        if (stroke > 0) return;
        stroke = STRIKE;
        strikes++;
        if (strikes <= 9) return effect('strike', MAST_AT);
        effect('slam', MAST_AT);
        finish(END.piece);
    }

    const walk = createWalker<Near>(map, emit, {
        at: STARTS[0],
        *targets() {
            if (phase === 'play' && game.round === 3)
                for (const [i] of facts.entries()) {
                    if (game.got.includes(i) || game.gone.includes(i)) continue;
                    yield {
                        kind: 'paper',
                        id: `${i}`,
                        i,
                        ...paperAt(i),
                        word: words.take,
                        tells: true,
                        over: 1,
                    };
                }
            if (phase === 'build' && !sorting)
                yield {
                    kind: 'mast',
                    ...MAST_AT,
                    word: words.build,
                    tells: true,
                };
            if (phase === 'end' && game.end === END.piece)
                yield {
                    kind: 'piece',
                    ...PIECE_AT,
                    word: words.pick,
                    tells: true,
                };
        },
        act(near) {
            if (near.kind === 'paper') return grab(near.i!);
            if (near.kind === 'mast') {
                sorting = true;
                return change();
            }
            emit({ type: 'right' });
            finish(END.old);
        },
        solids: (): Box[] => [
            ...edges(),
            ...(game.round >= 4
                ? bodies(game.round === 4 ? [ngan, it] : [ngan])
                : []),
        ],
    });

    /* Where it goes on */
    // It was closed while you read why the last answer was right.
    if (fights() && game.turn >= turns()) {
        game.round++;
        game.turn = 0;
    }
    set();
    if (game.round === 5) phase = 'end';
    else if (game.drill !== undefined) phase = 'drill';
    else if (game.round === 4) phase = 'build';
    /** Words that were not finished begin again, with the first step. */
    let resumes = game.round === 5 || (game.round === 4 && !game.turn);

    function hover(dt: number) {
        const small = game.round === 5 && game.end >= END.peace;
        const side =
            game.round === 2
                ? { x: slab.x + 6.4, z: slab.z - 2.6 }
                : game.round >= 4
                  ? small
                      ? SEAT
                      : { x: game.round === 4 ? -2.5 : -4.3, z: 2 }
                  : {
                        // From one side to the other with every question
                        x: (game.turn % 2 ? -8.6 : 8.6) + Math.sin(wind) * 0.5,
                        z: -2.4,
                    };
        const k = 1 - Math.exp(-(small ? 3 : 1.6) * dt);
        it.x += (side.x - it.x) * k;
        it.z += (side.z - it.z) * k;
        if (small) turnTo(it, SEAT.face, 4, dt);
        else turnTo(it, angle(it, walk.you), 5, dt);
    }

    return {
        walk,
        game,
        map,
        it,
        ngan,
        planes,
        get phase() {
            return phase;
        },
        get phaseTime() {
            return phaseTime;
        },
        get left() {
            return phase === 'play' && timed ? left : undefined;
        },
        get asks() {
            return game.round === 1 && (phase === 'ask' || phase === 'play')
                ? asks[game.turn]
                : undefined;
        },
        get step2() {
            return game.round === 2 && (phase === 'play' || phase === 'fall')
                ? steps[game.turn]
                : undefined;
        },
        get catching() {
            return game.round === 3 && (phase === 'ask' || phase === 'play');
        },
        /** The loudspeaker is speaking: its words hang there already. */
        get speaks() {
            return phase === 'ask';
        },
        get on() {
            return on;
        },
        get slab() {
            return slab;
        },
        get folded() {
            return folded;
        },
        options,
        paperAt,
        get hurt() {
            return hurt;
        },
        get sorting() {
            return sorting;
        },
        get duck() {
            return duck;
        },
        get reading() {
            return reading;
        },
        /** How many rings of the mast are lit. */
        get rings() {
            return rings();
        },
        get strikes() {
            return Math.min(9, strikes);
        },
        get endTime() {
            return endTime;
        },
        get pieces() {
            return pieces;
        },
        get reason() {
            return reasons.now;
        },
        /** Enter on the card of a round. */
        begin() {
            if (phase !== 'card') return;
            reasons.clear();
            ask();
        },
        /** One exercise is right. */
        drilled() {
            if (phase !== 'drill') return;
            game.drill = (game.drill ?? 0) + 1;
            if (game.drill < practice[game.round - 1].length) {
                keep();
                return change();
            }
            game.drill = undefined;
            game.shields = SHIELDS;
            reasons.clear();
            emit({ type: 'blink' });
            set();
            keep();
            ask();
        },
        paste,
        leave() {
            sorting = false;
            change();
        },
        /** One more piece of the ticket lies in its place. */
        put() {
            if (game.end !== END.ticket || pieces >= PIECES) return;
            pieces++;
            effect('paper');
            if (pieces === PIECES) {
                emit({ type: 'right' });
                teller.pause(4, () => finish(END.late));
            }
            change();
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            const { you } = walk;
            if (resumes) {
                resumes = false;
                if (game.round === 5) finish(game.end);
                else meet();
            }
            game.time += time;
            phaseTime += time;
            hurt += time;
            won += time;
            safe = Math.max(0, safe - time);
            wind += time;
            for (const each of folded) each.time += time;
            folded = folded.filter((each) => each.time < 1.4);
            teller.step(time);
            reasons.step(time);
            hover(time);
            turnTo(ngan, game.round === 5 ? 0 : angle(ngan, you), 5, time);

            if (phase === 'end') {
                endTime += time;
                if (strikes && game.end === END.clock) strike(time);
                walk.step(game.end === END.piece ? keys : STILL, dt);
                if (game.end !== END.piece)
                    faceTo(
                        you,
                        game.end === END.peace ? it : { x: 0, z: 0 },
                        time,
                    );
                return walk.look();
            }
            if (phase === 'fall') {
                walk.wait(dt);
                you.y -= time * (2 + phaseTime * 9);
                if (phaseTime < FALL) return;
                walk.put(slab, Math.PI);
                Object.assign(you, { air: 0, rise: 0, pace: 0 });
                return to('play');
            }
            const still = sorting || ['card', 'lost', 'drill'].includes(phase);
            walk.step(still ? STILL : keys, dt);
            if (phase === 'rest' && phaseTime > REST) return next();
            if (phase !== 'play') return walk.look();

            if (game.round === 1) stand(time);
            if (game.round === 2) {
                walk.teach('Space');
                land();
            }
            if (phase !== 'play') return walk.look();
            if (timed && left !== undefined) {
                left -= time;
                if (left <= 0) {
                    left = LIMITS[game.round - 1];
                    effect('whoosh');
                    const text = [why.late, why.lateBridge, why.lateFacts];
                    if (wrong(text[game.round - 1], titles.late)) return;
                }
            }
            // Who wants no clock gets no planes: it is the same hurry.
            if (timed) {
                nextPlane -= time;
                if (nextPlane <= 0) {
                    nextPlane = PLANES[game.round - 1];
                    planes.throw(it, you);
                    effect('plane', it);
                }
                if (planes.step(you, time) && !safe) {
                    if (!wasHit)
                        reasons.show({
                            right: false,
                            title: titles.hit,
                            text: why.hit,
                        });
                    wasHit = true;
                    hit();
                }
            }
            walk.look();
        },
        get goal() {
            const { round, turn, end } = game;
            if (game.done) return;
            if (phase === 'end')
                return [
                    goals.hear,
                    goals.talk,
                    goals.message,
                    goals.clock,
                    goals.pick,
                    goals.old,
                    goals.ticket,
                    goals.old,
                ][end];
            if (phase === 'build')
                return sorting ? goals.paste(turn + 1) : goals.mast;
            if (phase === 'card') return goals.ready;
            if (phase === 'lost' || phase === 'drill') return goals.practise;
            if (phase === 'ask') return goals.listen;
            return [
                goals.stand(turn),
                goals.jump(turn),
                goals.catch(game.got.length),
            ][round - 1];
        },
        get quest() {
            return game.round === 5
                ? quests.end
                : game.round === 4
                  ? quests.build
                  : quests.fight;
        },
        get mark(): Point | undefined {
            if (phase === 'build' && !sorting && !teller.on)
                return { ...MAST_AT, y: 3.6 };
            if (phase === 'end' && game.end === END.piece)
                return { ...PIECE_AT, y: 1.5 };
        },
        get busy() {
            return (
                sorting ||
                ['card', 'lost', 'drill', 'fall'].includes(phase) ||
                (phase === 'end' && game.end !== END.piece)
            );
        },
        get done() {
            return game.done;
        },
        get isNew() {
            return game.round === 1 && !game.turn && game.time === 0;
        },
        get shot(): Shot | undefined {
            const { end, round } = game;
            // The ring that has just been lit
            if (won > 0.5 && won < 3 && (phase === 'rest' || phase === 'end')) {
                const y = RINGS[Math.min(3, rings() - 1)];
                return lookFrom({ x: 0, y: y - 1.6, z: 0 }, 14, 0.12);
            }
            if (phase === 'end') {
                if (end === END.read)
                    return lookFrom(
                        { x: 0.4, y: 2.2 + glide(endTime, 2, 16) * 2.4, z: 0 },
                        11 + glide(endTime, 2, 16) * 6,
                        0.2,
                    );
                if (end === END.clock)
                    return lookFrom({ x: 0, y: CLOCK.y - 0.5, z: 0 }, 7, 0.1);
                if (end !== END.piece)
                    return lookFrom({ x: 0.6, y: 1, z: 3 }, 6.4, 0.3);
                return { zoom: 0.75 };
            }
            if (sorting) return lookFrom({ x: 0.2, y: 0.6, z: 0 }, 11.5, 0.24);
            if (phase === 'lost' || phase === 'drill')
                return lookFrom(
                    { x: walk.you.x + 2.4, y: 1.5, z: walk.you.z },
                    9,
                    0.3,
                    0,
                );
            if (round === 2)
                return lookFrom(
                    { x: slab.x + 0.3, y: 0, z: slab.z - 1.9 },
                    12.5,
                    0.72,
                    0,
                );
            if (round === 4)
                return lookFrom({ x: 0.3, y: 1.1, z: 2 }, 13, 0.5, 0);
            return lookFrom({ x: 0, y: 0, z: 2.6 }, 21, 0.78, 0);
        },
        get sky() {
            return game.round >= 4 ? SKY : undefined;
        },
        get tune() {
            if (game.round === 5) return 'home';
            if (game.round === 4) return 'square';
            return phase === 'drill' || phase === 'lost' ? 'dark' : 'storm';
        },
        talks: teller.talks,
        timed(on: boolean) {
            timed = on;
            if (!on) planes.clear();
        },
        nudge() {
            return undefined;
        },
        hidesMeaning: (line: Line) =>
            asks.some(
                ({ ask: { en } }, i) =>
                    line.en === en && game.round === 1 && game.turn <= i,
            ) ||
            (line.en === fair.en && game.round === 3) ||
            (line.en === said.old.en && game.end <= END.old),
        save: () => store.save(game),
        probe: () => ({
            ...game,
            phase,
            left,
            slab,
            options: options().map(({ word, at, there }) => ({
                word,
                ...at,
                there,
            })),
            papers:
                game.round === 3 ? facts.map((_, i) => paperAt(i)) : undefined,
            planes: planes.list,
            sorting,
            reading,
            pieces,
            talking: teller.on,
        }),
    } satisfies Run & Record<string, unknown>;
}
const SKY = { mood: CALM };
/** What the cards of the rounds say. */
export const cardOf = (round: number) => rounds[round - 1];
export type TowerRun = ReturnType<typeof createRun>;
