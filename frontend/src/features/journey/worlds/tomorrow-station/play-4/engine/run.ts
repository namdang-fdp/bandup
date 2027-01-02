/** Chapter 4 while it runs: up the hill, through three gates that ask, and the news in order. Draws nothing. */
import type { Box } from '@/features/town/engine/walk';
import type { Line } from '../../../../data/types';
import type { Point, Run, Shot, Target } from '../../../../street/chapter';
import { createForks } from '../../../../street/engine/forks';
import {
    lookAt,
    person,
    stand,
    walkTo,
} from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { HELP_AFTER } from '../../../../street/logic/sentence';
import { away, within, type Spot } from '../../../../street/logic/spot';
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
import { BOARD, FOOT, GATE, gateBox, H } from '../../place/hill';
import {
    BACK_AT,
    BOARD_AT,
    CALLS,
    CORNERED,
    courtAt,
    ENTRY,
    HEAPS,
    LEGS,
    map,
    pasteAt,
    STORM,
    TENTS,
    TURNING,
    ways,
} from '../data/map';
import {
    forks,
    gates,
    goals,
    misplaced,
    ORDER,
    quests,
    reasons as why,
    said,
    wholeWhy,
    words,
    type PartId,
    type Way,
} from '../data/talk';
import { holds, store, type Game } from '../logic/game';

export type Near = Target & {
    kind: 'sheet' | 'gate' | 'board';
    sheet?: number;
};
/** Metres a second: it is always quicker than you. */
const SPEED = 6.6;
/** How near you come before it runs on. */
const SHY = 4.4;
/** When you take long it tells you something. */
const BORED = 11;
/** Seconds for one gate. Then the wind turns, and that helps you. */
export const LIMIT = 40;
/** Under a sheet you crawl. */
const CRAWL = 0.5;
const DARK = { mood: STORM };

export function createRun(saved: Game, emit: Emit) {
    const game: Game = {
        ...saved,
        tried: [...saved.tried],
        parts: [...saved.parts],
        missed: { ...saved.missed },
    };
    const teller = createTeller(emit);
    const reasons = createReasons(emit);
    const change = () => emit({ type: 'change' });
    const keep = () => emit({ type: 'mission' });

    const it = person(LEGS[0].from);
    /** What it does: waits for you, runs, is gone in a cloud of paper, or can go no further. */
    let does: 'waits' | 'runs' | 'gone' | 'corner' = 'waits';
    let point = 0;
    let bored = 6;
    let story = 0;
    /** Seconds since it was gone in a cloud. */
    let puff: { at: Spot; time: number } | undefined;
    /** The gates fall shut behind it. */
    let shut = game.stage !== 'chase';
    let timed = true;
    let left: number | undefined;
    /** The wind has turned: the papers come to you. */
    let kind = false;
    let wind = 0;
    let held: number | undefined;
    /** Seconds since the gate shook. */
    let shaken = 9;
    /** Seconds since this gate opened, and which one. */
    let opened: { i: number; time: number } | undefined;
    /** The question has been read at this gate. */
    let asked = -1;
    let lit = false;
    let sorting = false;
    /** 1 it speaks, 2 the storm takes it. */
    let end = 0;
    let endTime = 0;

    const inGates = () => game.stage === 'gates' && game.gate < gates.length;
    const ask = () => gates[game.gate];

    /* The chase */

    function appear(leg: number) {
        Object.assign(it, { ...LEGS[leg].from, y: leg ? H : 0, air: 0 });
        does = 'waits';
        point = 0;
        bored = BORED;
    }
    function vanish() {
        does = 'gone';
        puff = { at: { x: it.x, z: it.z }, time: 0 };
        emit({ type: 'effect', name: 'paper', at: it });
    }
    function flee(dt: number) {
        const { you } = walk;
        if (does === 'waits') {
            lookAt(it, you, dt);
            stand(it, dt);
            bored -= dt;
            if (bored <= 0 && !teller.on) {
                bored = BORED + 5;
                teller.say([said.ducks[story++ % said.ducks.length]]);
            }
            if (away(it, you) < SHY) {
                does = 'runs';
                emit({ type: 'effect', name: 'giggle', at: it });
                walk.teach('Shift');
            }
            return;
        }
        if (does !== 'runs') return;
        const { way } = LEGS[game.fork];
        if (walkTo(it, way[point], SPEED, dt)) point++;
        const over = HEAPS.some(
            ([x0, x1, z0, z1]) =>
                it.x > x0 - 1 && it.x < x1 + 0.4 && it.z > z0 && it.z < z1,
        );
        if (it.air === 0 && over) it.rise = 3.4;
        it.rise -= 9.8 * dt;
        it.air = Math.max(0, it.air + it.rise * dt);
        if (it.air === 0) it.rise = 0;
        if (point < way.length) return;
        if (game.fork < forks.length) return vanish();
        // Through all three gates, and they close
        corner();
        shut = true;
        emit({ type: 'effect', name: 'slam', at: { x: GATE.x, z: GATE.z[0] } });
        game.stage = 'gates';
        keep();
    }
    function corner() {
        Object.assign(it, { ...CORNERED, y: H, air: 0, run: false });
        does = 'corner';
    }
    const turnings = createForks<Way>({
        forks,
        calls: CALLS.map(({ who, area }, i) => ({
            area,
            from: { x: who.x, z: who.z, y: (i ? H : 0) + 1.7 },
        })),
        ways,
        at: () => (game.stage === 'chase' ? game.fork : -1),
        turn(way) {
            const { fork } = game;
            const now = game.stage === 'chase' ? forks[fork] : undefined;
            if (!now) return;
            if (way === now.right) {
                game.fork++;
                appear(game.fork);
                reasons.show({
                    right: true,
                    title: words.way,
                    line: now.call,
                    text: why[fork].right,
                });
                emit({ type: 'help' });
                keep();
            } else if (now.wrong.includes(way)) {
                const missed = (game.missed[fork] ?? 0) + 1;
                game.missed[fork] = missed;
                reasons.show({
                    right: false,
                    title: words.dead,
                    text: why[fork].wrong,
                });
                if (missed >= HELP_AFTER) emit({ type: 'help', page: 0 });
                keep();
            }
        },
        say: (line, from) => {
            if (!teller.waits) teller.say([line], undefined, from);
        },
    });

    /* The gates */

    /** Where paper `i` of this gate flies now. */
    function sheetAt(i: number): Point {
        const a = wind * 0.42 + (i * Math.PI * 2) / 3;
        const { you } = walk;
        const k = kind ? { x: you.x, z: you.z - 0.2, w: 1.3, d: 1.1 } : loop();
        return {
            x: k.x + Math.sin(a) * k.w,
            z: k.z + Math.cos(a) * k.d,
            y: H + 1.15 + Math.sin(wind * 1.7 + i * 2) * 0.22,
        };
    }
    const loop = () => ({
        x: GATE.x,
        z: GATE.z[game.gate] + 3.5,
        w: 3.1,
        d: 1.7,
    });
    function arrive(dt: number) {
        const { you } = walk;
        const z = GATE.z[game.gate];
        const here = within([51, 60, z, z + 6.6], you);
        if (asked !== game.gate && here) {
            asked = game.gate;
            left = LIMIT;
            kind = false;
            lit = false;
            teller.say([ask().ask], undefined, { x: GATE.x, z, y: H + 3.2 });
            emit({ type: 'effect', name: 'fizz', at: { x: GATE.x, z } });
            change();
        }
        if (asked !== game.gate) return;
        wind += dt;
        if (left === undefined || !timed || teller.on) return;
        left -= dt;
        if (left > 0) return;
        left = undefined;
        kind = true;
        emit({ type: 'effect', name: 'plane', at: you });
        change();
    }
    function paste() {
        if (held === undefined) return;
        const sheet = ask().sheets[held];
        const at = { x: GATE.x, z: GATE.z[game.gate] };
        const id = `g${game.gate}`;
        if (!sheet.right) {
            game.tried.push(held);
            held = undefined;
            shaken = 0;
            lit = true;
            const missed = (game.missed[id] ?? 0) + 1;
            game.missed[id] = missed;
            reasons.show({ right: false, text: sheet.why });
            emit({ type: 'effect', name: 'growl', at });
            teller.say([said.asked, ask().ask], undefined, {
                ...at,
                y: H + 3.2,
            });
            if (missed >= HELP_AFTER) emit({ type: 'help', page: 1 });
            return keep();
        }
        reasons.show({
            right: true,
            title: ask().ask,
            line: { who: 'bu', en: sheet.en, vi: sheet.vi },
            text: sheet.why,
        });
        emit({ type: 'help' });
        emit({ type: 'effect', name: 'step', at });
        opened = { i: game.gate, time: 0 };
        held = undefined;
        left = undefined;
        kind = false;
        lit = false;
        game.tried = [];
        game.gate++;
        if (game.gate === gates.length) game.stage = 'news';
        keep();
    }

    /* The news */

    function check() {
        const good = holds(game.parts);
        if (good === ORDER.length) {
            sorting = false;
            reasons.show({ right: true, text: wholeWhy });
            emit({ type: 'help' });
            end = 1;
            endTime = 0;
            walk.put({ x: 55.2, z: -41.4 }, Math.PI);
            keep();
            return teller.pause(2.6, () =>
                teller.say(said.sad, () => {
                    end = 2;
                    endTime = 0;
                    emit({ type: 'effect', name: 'growl', at: CORNERED });
                    teller.pause(2.2, () =>
                        teller.say([said.storm], () =>
                            teller.pause(1, () => {
                                game.stage = 'done';
                                keep();
                                emit({ type: 'over' });
                            }),
                        ),
                    );
                }),
            );
        }
        const wrong = game.parts[good];
        game.parts = game.parts.slice(0, good);
        const missed = (game.missed.news ?? 0) + 1;
        game.missed.news = missed;
        reasons.show({
            right: false,
            text: misplaced[wrong],
            title: undefined,
        });
        emit({ type: 'effect', name: 'paper', at: BOARD });
        if (missed >= HELP_AFTER) emit({ type: 'help', page: 2 });
        keep();
    }

    function* targets(): Generator<Near> {
        if (end || sorting || game.stage === 'chase') return;
        if (game.stage === 'news') {
            yield {
                kind: 'board',
                ...BOARD_AT,
                word: words.board,
                tells: true,
            };
            return;
        }
        if (asked !== game.gate) return;
        if (held !== undefined)
            yield {
                kind: 'gate',
                ...pasteAt(game.gate),
                word: words.paste,
                tells: true,
            };
        for (const [i] of ask().sheets.entries()) {
            if (i === held || game.tried.includes(i)) continue;
            const at = sheetAt(i);
            yield {
                kind: 'sheet',
                id: `${i}`,
                sheet: i,
                ...at,
                y: at.y + 0.35,
                word: held === undefined ? words.take : words.swap,
                tells: true,
                over: 0.75,
            };
        }
    }
    function act(near: Near) {
        if (near.kind === 'board') {
            sorting = true;
            return change();
        }
        if (near.kind === 'gate') return paste();
        held = near.sheet;
        emit({ type: 'effect', name: 'paper', at: near });
        change();
    }

    const startsAt = (): Spot & { face: number } => {
        if (game.stage === 'chase') return BACK_AT[game.fork];
        if (game.stage === 'gates') return courtAt(game.gate);
        return { x: GATE.x, z: FOOT[3] - 1.2, face: Math.PI };
    };
    const walk = createWalker<Near>(map, emit, {
        at: startsAt(),
        targets,
        act,
        solids: (): Box[] => [
            ...(walk.you.air < 0.26 ? HEAPS : []),
            ...(shut
                ? GATE.z.flatMap((_, i) => (i >= game.gate ? [gateBox(i)] : []))
                : []),
            ...bodies([...callers, does === 'corner' && !end ? it : undefined]),
        ],
    });
    const callers = CALLS.map(({ who }, i) => ({
        ...person(who),
        y: i ? H : 0,
    }));
    walk.you.face = startsAt().face;
    if (game.stage !== 'chase') corner();
    else appear(game.fork);
    turnings.start(0.6);

    const under = () =>
        walk.you.air === 0 && TENTS.some((area) => within(area, walk.you));
    /** All is sorted, but it was closed before the end. */
    let resumed = game.stage === 'news' && holds(game.parts) === ORDER.length;

    return {
        walk,
        game,
        map,
        it,
        callers,
        get does() {
            return does;
        },
        get puff() {
            return puff;
        },
        get shut() {
            return shut;
        },
        get shaken() {
            return shaken;
        },
        get opened() {
            return opened;
        },
        get held() {
            return held;
        },
        get left() {
            return timed && inGates() && asked === game.gate ? left : undefined;
        },
        get kind() {
            return kind;
        },
        /** The gate has asked, and its papers fly. */
        get asks() {
            return inGates() && asked === game.gate ? ask() : undefined;
        },
        /** The gate is speaking: its words hang there already. */
        get speaks() {
            return inGates() && teller.on;
        },
        /** The words that count are lit. */
        get lit() {
            return lit;
        },
        sheetAt,
        get sorting() {
            return sorting;
        },
        get under() {
            return under();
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
        /** Hangs a sentence up, or takes it down again with all that came after. */
        place(id: PartId) {
            if (!sorting) return;
            const at = game.parts.indexOf(id);
            if (at >= 0) game.parts = game.parts.slice(0, at);
            else if (game.parts.length < ORDER.length) game.parts.push(id);
            emit({ type: 'effect', name: 'paper', at: BOARD });
            change();
        },
        check() {
            if (sorting && game.parts.length === ORDER.length) check();
        },
        leave() {
            sorting = false;
            change();
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            game.time += time;
            teller.step(time);
            reasons.step(time);
            shaken += time;
            if (opened) opened.time += time;
            if (puff && (puff.time += time) > 1.6) puff = undefined;
            const { you } = walk;
            if (resumed) {
                resumed = false;
                sorting = true;
                check();
            }
            if (end) {
                endTime += time;
                walk.step(STILL, dt);
                faceTo(you, it, time);
                lookAt(it, you, time);
                if (end === 2) it.y = H + glide(endTime, 0.8, 4.6) * 9;
                return;
            }
            const low = under();
            walk.step(
                sorting ? STILL : { ...keys, jump: keys.jump && !low },
                dt,
                low ? CRAWL : 1,
            );
            if (HEAPS.some((box) => near(box, you))) walk.teach('Space');
            if (game.stage === 'chase') {
                flee(time);
                turnings.step(you, time);
            } else if (does === 'corner') lookAt(it, you, time);
            if (inGates()) arrive(time);
            walk.look();
        },
        get goal() {
            const { stage, gate } = game;
            if (stage === 'done') return;
            if (end) return goals.end;
            if (stage === 'chase')
                return does === 'gone' ? goals.listen : goals.chase;
            if (stage === 'news') return sorting ? goals.news : goals.board;
            if (asked !== gate) return goals.through;
            return held === undefined ? goals.catch(gate) : goals.paste(gate);
        },
        get quest() {
            return quests[game.stage === 'done' ? 'news' : game.stage];
        },
        get mark(): Point | undefined {
            if (end || sorting || game.stage === 'done') return;
            if (game.stage === 'chase') {
                if (does === 'waits') return { ...it, y: it.y + 2.1 };
                if (does === 'runs') return;
                // Which way is the question. Who was wrong twice may see it.
                return (game.missed[game.fork] ?? 0) >= HELP_AFTER
                    ? ENTRY[game.fork]
                    : TURNING[game.fork];
            }
            if (game.stage === 'news') return { ...BOARD_AT, y: H + 3.1 };
            if (asked !== game.gate) return mid();
            return held === undefined
                ? undefined
                : { ...pasteAt(game.gate), y: H + 2.7 };
        },
        get busy() {
            return sorting || end > 0;
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'chase' && !game.fork && game.time === 0;
        },
        get shot(): Shot | undefined {
            if (end === 2 || game.stage === 'done')
                return lookFrom(
                    {
                        x: 56.4,
                        y: H + 1.6 + glide(endTime, 0.8, 4.6) * 8.6,
                        z: -43,
                    },
                    10 + glide(endTime, 0.8, 4.6) * 9,
                    0.3,
                );
            if (end)
                return lookFrom({ x: 55.7, y: H + 0.9, z: -42.4 }, 5.4, 0.36);
            if (sorting)
                return lookFrom(
                    { x: BOARD.x + 1, y: H - 1.2, z: BOARD.z },
                    13,
                    0.3,
                );
            if (inGates() && asked === game.gate)
                return lookFrom(
                    { x: GATE.x + 0.1, y: H - 0.5, z: GATE.z[game.gate] + 3.6 },
                    12,
                    0.72,
                );
            if (game.stage === 'chase') return { zoom: 1.2 };
        },
        get pose() {
            return { digs: under() };
        },
        get sky() {
            return end === 2 || game.stage === 'done' ? DARK : undefined;
        },
        get tune() {
            if (end) return 'dark';
            return {
                chase: 'run',
                gates: 'hurry',
                news: 'square',
                done: 'dark',
            }[game.stage];
        },
        talks: teller.talks,
        timed(on: boolean) {
            timed = on;
            if (!on) left = undefined;
        },
        nudge() {
            return undefined;
        },
        hidesMeaning: (line: Line) =>
            forks.some(
                ({ call }, i) => line.en === call.en && game.fork <= i,
            ) ||
            gates.some(
                ({ ask: { en } }, i) => line.en === en && game.gate <= i,
            ),
        save: () => store.save(game),
        probe: () => ({
            stage: game.stage,
            fork: game.fork,
            gate: game.gate,
            does,
            held,
            left,
            kind,
            asked: asked === game.gate,
            sheets: inGates() ? [0, 1, 2].map(sheetAt) : [],
            parts: game.parts,
            sorting,
            end,
            talking: teller.on,
        }),
    } satisfies Run & Record<string, unknown>;

    /** The middle of the next court. */
    function mid(): Point {
        const { x, z } = courtAt(game.gate);
        return { x, z, y: H + 2.1 };
    }
}
const near = ([x0, x1, z0, z1]: Box, { x, z }: Spot) =>
    within([x0 - 1.4, x1 + 1.4, z0 - 1.4, z1 + 1.4], { x, z });
export type HillRun = ReturnType<typeof createRun>;
