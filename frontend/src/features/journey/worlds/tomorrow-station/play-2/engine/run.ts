/** Chapter 2 while it runs: six bulbs in the dark, and six lines they belong to. Draws nothing. */
import type { Line } from '../../../../data/types';
import type { Point, Run, Shot, Target } from '../../../../street/chapter';
import {
    person,
    stand,
    turnTo,
    walkTo,
} from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { HELP_AFTER } from '../../../../street/logic/sentence';
import { angle, type Spot } from '../../../../street/logic/spot';
import {
    createReasons,
    createTeller,
    faceTo,
    glide,
    lookFrom,
    stepBeside,
    STILL,
    type Emit,
    type Keys,
} from '../../kit/stage';
import { text } from '../../kit/words';
import { IN, MOODS_INSIDE, STUDIO_DOOR } from '../../place/station';
import {
    FIRST,
    KHANG_WAY,
    lampAt,
    LISTEN,
    map,
    NGAN,
    OUTSIDE,
    SHOWN,
    START,
    WINDOW,
    wireAt,
} from '../data/map';
import {
    BULBS,
    bulbs,
    goals,
    HAUNTS,
    mutters,
    quest,
    said,
    seen,
    wires,
    words,
    type BulbId,
} from '../data/talk';
import { inBag, nextWire, store, type Game } from '../logic/game';
import { createShadow } from './shadow';

export type Near = Target &
    (
        | { kind: 'ngan' }
        | { kind: 'bulb'; id: BulbId }
        | { kind: 'wire'; id: BulbId }
    );

/** Seconds: to take a bulb, a flight, a scene in paper, and until the radio can play again. */
export const TAKE = 2;
export const FLIGHT = 2.8;
export const SILLY = 3.6;
export const RADIO = 16;
/** So often it may find you. */
export const MOST = 3;
/** After it has found you, it takes so long until it can again. */
const REST = 3.5;

const moods = MOODS_INSIDE.map((mood) => ({ mood }));

export function createRun(
    saved: Game,
    emit: Emit,
    random: () => number = Math.random,
) {
    const game: Game = {
        ...saved,
        taken: [...saved.taken],
        joined: [...saved.joined],
        missed: { ...saved.missed },
    };
    const teller = createTeller(emit);
    const reasons = createReasons(emit);
    const change = () => emit({ type: 'change' });
    const keep = () => emit({ type: 'mission' });

    /** How much of the bulb before you is unscrewed, in seconds. */
    let part = 0;
    let suspicion = 0;
    let safe = 0;
    let wait = 0;
    /** A paper plane takes you to the lobby. */
    let fly: { time: number; from: Spot } | undefined;
    /** You look at one line and choose its bulb. */
    let asking: BulbId | undefined;
    /** Wrong bulbs at this line. */
    const tried: Partial<Record<BulbId, BulbId[]>> = {};
    /** What the paper plays now. */
    let silly: { id: BulbId; time: number } | undefined;
    /** The power is back: 0 nothing yet, 1 it is seen, 2 it is in the pipe, 3 Khang is there. */
    let end = 0;
    let endTime = 0;
    let khangAt = 0;

    const ngan = person(NGAN);
    const khang = person({ ...KHANG_WAY[0], face: Math.PI });
    const shadow = createShadow({
        random,
        say: (line) => teller.say([line]),
        arrived: (haunt) => {
            if (game.stage === 'bulbs')
                emit({ type: 'meant', line: mutters[haunt] });
        },
        noise: (name, at) => emit({ type: 'effect', name, at }),
    });

    const ended = () => end > 0 || game.stage === 'done';
    const busy = () => !!asking || !!silly || !!fly || ended();

    function* targets(): Generator<Near> {
        if (busy() || teller.waits) return;
        if (game.stage === 'meet')
            yield {
                kind: 'ngan',
                x: NGAN.x,
                z: NGAN.z + 1.6,
                y: 1.75,
                word: words.talk,
                tells: true,
            };
        if (game.stage === 'bulbs')
            for (const id of BULBS)
                if (!game.taken.includes(id))
                    yield {
                        kind: 'bulb',
                        id,
                        ...lampAt[id],
                        y: 1.35,
                        word: words.unscrew,
                        tells: true,
                        hold: {
                            part: () => part / TAKE,
                            bad: () =>
                                shadow.doing === 'warn' ||
                                shadow.doing === 'look',
                        },
                    };
        if (game.stage === 'wires')
            for (const id of BULBS)
                if (!game.joined.includes(id))
                    yield {
                        kind: 'wire',
                        id,
                        ...wireAt(id),
                        z: wireAt(id).z + 0.7,
                        word: words.put,
                        tells: true,
                    };
    }
    function act(near: Near) {
        if (near.kind === 'ngan')
            teller.say(said.meet, () => {
                game.stage = 'bulbs';
                emit({ type: 'blink' });
                walk.put(OUTSIDE, OUTSIDE.face);
                shadow.calm('store');
                keep();
            });
        if (near.kind === 'wire') {
            asking = near.id;
            reasons.clear();
            change();
        }
    }
    const walk = createWalker<Near>(map, emit, {
        at:
            game.stage === 'bulbs'
                ? OUTSIDE
                : game.stage === 'wires' || game.stage === 'done'
                  ? { x: 17, z: -10 }
                  : START,
        targets,
        act,
        // She has locked it, and opens when you bring all of them.
        solids: () => (game.stage === 'bulbs' ? [STUDIO_DOOR] : []),
    });
    walk.you.face = START.face;

    function take(id: BulbId) {
        part = 0;
        game.taken.push(id);
        emit({ type: 'effect', name: 'bulb', at: lampAt[id] });
        const { word, vi, does } = bulbs[id];
        reasons.show({
            right: true,
            text: does,
            line: { who: 'bu', en: word, vi },
            title: words.have,
        });
        if (game.taken.length === BULBS.length) {
            game.stage = 'wires';
            suspicion = 0;
        }
        keep();
    }
    /** It has noticed something. The third time you fly. */
    function notice(why?: keyof typeof seen) {
        suspicion++;
        safe = REST;
        part = 0;
        if (suspicion < MOST) {
            if (why)
                reasons.show({
                    right: false,
                    text: seen[why],
                    title: words.seen,
                });
            return change();
        }
        suspicion = 0;
        game.flown++;
        // After a wrong word, the reason for that one stays.
        if (why)
            reasons.show({
                right: false,
                text: seen.flown,
                title: words.seen,
            });
        asking = undefined;
        silly = undefined;
        fly = { time: 0, from: { x: walk.you.x, z: walk.you.z } };
        emit({ type: 'effect', name: 'fold', at: walk.you });
        keep();
    }
    function inTheAir(dt: number) {
        if (!fly) return;
        fly.time += dt;
        const go = glide(fly.time, 0.7, FLIGHT);
        const { landing } = IN;
        const { you } = walk;
        you.x = fly.from.x + (landing.x - fly.from.x) * go;
        you.z = fly.from.z + (landing.z - fly.from.z) * go;
        you.air =
            Math.sin(Math.PI * go) * 3.4 + Math.min(0.3, fly.time) * (1 - go);
        you.face = angle(fly.from, landing);
        walk.wait(dt);
        if (fly.time < FLIGHT) return;
        fly = undefined;
        you.air = 0;
        walk.put(landing, 0.4);
        safe = REST;
        if (game.stage === 'bulbs')
            shadow.calm(shadow.haunt === 'lobby' ? 'store' : shadow.haunt);
        emit({ type: 'effect', name: 'rustle', at: landing });
        change();
    }

    function finish() {
        end = 1;
        endTime = 0;
        asking = undefined;
        emit({ type: 'effect', name: 'power', at: IN.stage });
        keep();
        teller.pause(1.6, () =>
            teller.say([said.shown], () => {
                end = 2;
                endTime = 0;
                emit({ type: 'effect', name: 'rustle', at: IN.vent });
                teller.pause(1.7, () => {
                    end = 3;
                    emit({ type: 'blink' });
                    walk.put(LISTEN, LISTEN.face);
                    reasons.clear();
                    teller.say([said.news, ...said.hook], () => {
                        game.stage = 'done';
                        keep();
                        emit({ type: 'over' });
                    });
                });
            }),
        );
    }

    /** Only where it is. Whether you see more than a shadow is for the picture. */
    function scribbleAt():
        (Spot & { face: number; y?: number; size?: number }) | undefined {
        if (game.stage === 'bulbs') return shadow.who;
        if (end === 1) return SHOWN;
        if (end === 2) {
            const go = glide(endTime, 0.1, 1.5);
            return {
                x: SHOWN.x + (IN.vent.x - SHOWN.x) * go,
                y: Math.sin(go * Math.PI) * 0.6 + go * 0.4,
                z: SHOWN.z + (IN.vent.z - SHOWN.z) * go,
                face: 2.4,
                size: 1 - go * 0.93,
            };
        }
        if (game.stage === 'wires' && !ended()) return WINDOW;
    }

    // All six shine, but the game was closed before the end.
    let resumed = game.stage === 'wires' && !nextWire(game);

    return {
        walk,
        game,
        map,
        shadow,
        people: { ngan, khang },
        get part() {
            return part / TAKE;
        },
        get suspicion() {
            return suspicion;
        },
        /** Seconds until the radio can play again. */
        get wait() {
            return wait;
        },
        get fly() {
            return fly;
        },
        get asking() {
            return silly ? undefined : asking;
        },
        get at() {
            return asking;
        },
        get tried(): readonly BulbId[] {
            return (asking && tried[asking]) ?? [];
        },
        get silly() {
            return silly;
        },
        get end() {
            return end;
        },
        get endTime() {
            return endTime;
        },
        get reason() {
            return reasons.now;
        },
        get bag() {
            return inBag(game);
        },
        /** What the chapter shows of Scribble: where it is, and whether only as a shadow. */
        get scribble() {
            return scribbleAt();
        },
        /** The little radio, where you put it down. */
        decoy() {
            if (game.stage !== 'bulbs' || wait > 0 || fly) return;
            if (shadow.doing === 'run' || shadow.doing === 'listen') return;
            wait = RADIO;
            part = 0;
            const { you } = walk;
            emit({ type: 'effect', name: 'fizz', at: you });
            shadow.call({ x: you.x, z: you.z });
            change();
        },
        /** This bulb goes into the line you look at. */
        join(id: BulbId) {
            if (!asking || silly || tried[asking]?.includes(id)) return;
            const wire = wires[asking];
            if (id === asking) {
                game.joined.push(id);
                reasons.show({
                    right: true,
                    text: wire.needs,
                    line: wire.line,
                });
                emit({ type: 'effect', name: 'bulb', at: wireAt(id) });
                emit({ type: 'help' });
                emit({
                    type: 'built',
                    text: wire.line.en,
                    misses: game.missed[id] ?? 0,
                });
                asking = undefined;
                keep();
                if (!nextWire(game)) finish();
                return;
            }
            const missed = (game.missed[asking] ?? 0) + 1;
            game.missed[asking] = missed;
            (tried[asking] ??= []).push(id);
            silly = { id: asking, time: 0 };
            reasons.show({
                right: false,
                text: text(
                    `${bulbs[id].does.en} ${wire.needs.en}`,
                    `${bulbs[id].does.vi} ${wire.needs.vi}`,
                ),
            });
            emit({ type: 'effect', name: 'spark', at: wireAt(asking) });
            emit({ type: 'effect', name: 'giggle', at: WINDOW });
            if (missed >= HELP_AFTER)
                emit({ type: 'help', page: BULBS.indexOf(asking) });
            keep();
        },
        /** You look at another line first. */
        leave() {
            if (!asking || silly) return;
            asking = undefined;
            change();
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            game.time += time;
            teller.step(time);
            reasons.step(time);
            wait = Math.max(0, wait - time);
            safe = Math.max(0, safe - time);
            if (resumed) {
                resumed = false;
                finish();
            }
            stand(ngan, time);
            if (fly) return inTheAir(time);
            const { you } = walk;
            if (ended()) {
                endTime += time;
                walk.step(STILL, dt);
                if (end === 3 || game.stage === 'done') {
                    if (khangAt < KHANG_WAY.length) {
                        if (walkTo(khang, KHANG_WAY[khangAt], 4.2, time))
                            khangAt++;
                    } else {
                        stand(khang, time);
                        turnTo(khang, angle(khang, you), 5, time);
                    }
                }
                const spot = scribbleAt() ?? khang;
                faceTo(you, spot, time);
                walk.look();
                return;
            }
            if (silly) {
                silly.time += time;
                walk.wait(dt);
                if (silly.time > SILLY) {
                    silly = undefined;
                    change();
                    notice();
                }
                return;
            }
            const talks = teller.waits && game.stage === 'meet';
            walk.step(asking || talks ? STILL : keys, dt);
            if (talks) faceTo(you, ngan, time);
            if (asking)
                stepBeside(
                    you,
                    { ...wireAt(asking), z: wireAt(asking).z + 0.5 },
                    time,
                    -0.6,
                );
            if (game.stage === 'bulbs') {
                shadow.step(time);
                const why = safe ? undefined : shadow.finds(you);
                if (why) {
                    emit({ type: 'effect', name: 'growl', at: shadow.who });
                    notice(why);
                    if (fly) return;
                }
                const near = walk.near;
                if (near?.kind === 'bulb' && keys.hold) {
                    part += time;
                    if (part >= TAKE) take(near.id as BulbId);
                } else part = Math.max(0, part - time * 1.5);
            }
            walk.look();
        },
        get goal() {
            if (game.stage === 'done') return;
            if (fly) return goals.fly;
            if (end) return goals.end;
            if (silly) return wires[silly.id].silly;
            if (game.stage === 'meet') return goals.meet;
            if (game.stage === 'bulbs') return goals.bulbs(game.taken.length);
            return walk.you.z > -5 && !game.joined.length
                ? goals.back
                : goals.wires(game.joined.length);
        },
        quest,
        get mark(): Point | undefined {
            if (busy()) return;
            if (game.stage === 'meet') return { ...NGAN, y: 2.1 };
            if (game.stage === 'bulbs')
                return game.taken.length
                    ? undefined
                    : { ...lampAt[FIRST], y: 2.7 };
            // The first line, or the way back to it
            if (walk.you.z > -5) return { ...IN.studioDoor, y: 2.4 };
            const id = nextWire(game);
            return id && !game.joined.length
                ? { ...wireAt(id), y: 2.3 }
                : undefined;
        },
        get busy() {
            return busy();
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'meet' && game.time === 0;
        },
        get shot(): Shot | undefined {
            if (end === 1 || end === 2)
                return lookFrom({ x: 28.6, y: 0.9, z: -9 }, 6.4, 0.5);
            if (ended())
                return lookFrom({ x: 19.3, y: 0.9, z: -8.4 }, 6.4, 0.45);
            if (silly)
                return lookFrom(
                    { x: IN.stage.x, y: 0.8, z: IN.stage.z },
                    8,
                    0.6,
                );
            if (asking) return { talk: wireAt(asking) };
            if (teller.waits && game.stage === 'meet') return { talk: NGAN };
            if (fly) return { zoom: 1.5 };
            if (game.stage === 'bulbs') return { zoom: 1.3 };
        },
        get sky() {
            return moods[game.joined.length];
        },
        get tune() {
            return game.joined.length === BULBS.length ? 'square' : 'dark';
        },
        talks: teller.talks,
        nudge() {
            return undefined;
        },
        /** You have to understand where it goes, before it is there. */
        hidesMeaning: (line: Line) =>
            HAUNTS.some((each) => mutters[each].en === line.en),
        save: () => store.save(game),
        probe: () => ({
            stage: game.stage,
            taken: game.taken,
            joined: game.joined,
            asking,
            silly: silly?.id,
            suspicion,
            part,
            flying: !!fly,
            end,
            wait,
            shadow: {
                x: shadow.who.x,
                z: shadow.who.z,
                doing: shadow.doing,
                haunt: shadow.haunt,
            },
            talking: teller.on,
        }),
    } satisfies Run & Record<string, unknown>;
}
export type StationRun = ReturnType<typeof createRun>;
