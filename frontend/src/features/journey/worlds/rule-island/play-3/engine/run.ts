/** The third morning, frame by frame: a team, six orders in your ear, and a key. */
import { ease, type Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Text } from '../../../../data/types';
import type { Point, Run, Target } from '../../../../street/chapter';
import {
    lookAt,
    person,
    stand,
    walkTo,
} from '../../../../street/engine/person';
import { VIEW } from '../../../../street/engine/view';
import { createWalker } from '../../../../street/engine/walker';
import {
    angle,
    away,
    within,
    wrap,
    type Area,
    type Spot,
} from '../../../../street/logic/spot';
import { count, createDesk, type DeskEvent } from '../../place/desk';
import { trot } from '../../place/move';
import type { Sheep } from '../../place/people';
import { TOWER } from '../../place/spots';
import {
    BAO,
    BELL,
    COACH,
    FLAG,
    GATE,
    HANH,
    KIEN,
    LAST,
    LINE,
    map,
    mudSolid,
    PAST,
    POOL,
    SECOND,
    SHEEP,
    SLOTS,
    TABLE,
    TAG,
    TAGGED,
    TEAM,
    WET,
} from '../data/map';
import {
    asks,
    bao as tale,
    legs,
    notes,
    nudges,
    orders,
    results,
    said,
    type AskId,
    type OrderId,
} from '../data/talk';
import { MAY, order, store, type Game } from '../logic/game';
import { beltIn, HIS, ropesIn, share, spotAt } from '../logic/track';
import { createRelay } from './relay';

type Keys = Input & { hold?: boolean };
type Near = Target & { kind: 'hanh' | 'bao' | 'kien' | 'water' | 'bell' };
export type RaceRun = ReturnType<typeof createRun>;

/** Above the heads of the team. */
const HORN: Point = { x: 7.4, y: 2.6, z: 5.8 };
const FLOCK: readonly Spot[] = [
    { x: 11.3, z: 5.9 },
    { x: 12.6, z: 8 },
    { x: 13.3, z: 5.8 },
    { x: 14.3, z: 8.1 },
    { x: 11.7, z: 8.1 },
    { x: 14.9, z: 5.9 },
];
/** At the door of the tower, in the end. */
const DOOR: Spot = { x: TOWER.x, z: TOWER.z + 1.7 };
const HOOK = {
    from: { x: TOWER.x + 1.6, y: 3.1, z: TOWER.z + 8 },
    at: { x: TOWER.x - 0.2, y: 1.4, z: TOWER.z },
};
const WALL_X = TAGGED.x - 0.6;
/** How much slower you go while the coach speaks: there is time to understand. */
const LISTENS = 0.68;

export function createRun(start: Game, emit: (event: DeskEvent) => void) {
    let game = start;
    const save = () => emit({ type: 'mission' });
    const desk = createDesk({
        emit,
        missed(id) {
            game = { ...game, missed: count(game.missed, id) };
            save();
            return game.missed[id];
        },
    });
    const change = (to: Partial<Game>) => {
        game = { ...game, ...to };
        save();
    };
    const effect = (name: string, at: Spot) =>
        emit({ type: 'effect', name, at });

    let telling = false;
    let greeted = false;
    /** The order that counts now. */
    let now: OrderId | undefined;
    /** What was done right or wrong since you ran past it last. */
    let judged = new Set<OrderId>();
    /** Seconds that something has been wrong, for the order that counts now. */
    let wrong = 0;
    let slow = { pace: 1, left: 0 };
    /** Seconds that Bu spins on the wet floor or drinks. */
    let spins = 0;
    let drinks = 0;
    let rung =
        game.stage === 'flag' || game.stage === 'won' || game.stage === 'done';
    let rang = 99;
    let scolded = false;
    let timed = true;
    let hook = game.stage === 'done';
    let opened = game.stage === 'done';
    /** Mr. Kien on his way round, from 0 to 1. */
    let his = 0;
    /** Bao is on his way to the flag. */
    let sprint: 'won' | 'lost' | undefined;

    const kien = person({ ...KIEN, face: 0.3 });
    const hanh = person({ ...HANH, face: -0.8 });
    const bao = person({ ...BAO, face: 0.9 });
    const sheep: Sheep[] = FLOCK.map((spot, i) => ({
        ...spot,
        face: i,
        stride: i,
        pace: 0,
        eats: i % 2 === 0,
    }));

    function begins(): Spot & { face: number } {
        const { stage } = game;
        if (stage === 'team') return { ...TEAM, face: 0.4 };
        if (stage === 'first') return { ...LINE, face: Math.PI / 2 };
        if (stage === 'bao') return { ...TAG, face: 0 };
        if (stage === 'second') return { ...SECOND, face: -Math.PI / 2 };
        return stage === 'flag'
            ? { x: 3.4, z: 11.2, face: Math.PI }
            : { ...DOOR, face: Math.PI };
    }
    const solids = (): Box[] => [mudSolid, ...(rung ? [] : [GATE])];
    const walk = createWalker<Near>(map, emit, {
        at: begins(),
        solids,
        targets,
        act,
    });
    const { you } = walk;
    you.face = begins().face;

    const relay = createRelay(bao, (what) => {
        if (what === 'grip') effect('clack', bao);
        if (what === 'top' || what === 'hop') effect('hop', bao);
        if (what === 'chat') ask('talk');
        if (what === 'splash') {
            effect('water', bao);
            desk.why('hint', notes.splash);
        }
        if (what === 'there') {
            effect('cheer', bao);
            change({ stage: 'second' });
            walk.put(SECOND, -Math.PI / 2);
            call(order(game.round)[0]);
        }
    });

    function* targets(): Generator<Near> {
        if (telling || desk.asking || desk.choosing) return;
        const { stage, solved } = game;
        const talk = { word: 'talk', tells: true, over: 0.35, y: 1.4 } as const;
        if (stage === 'team') {
            if (!solved.includes('coach'))
                yield { kind: 'hanh', x: hanh.x, z: hanh.z, ...talk };
            else if (!solved.includes('climbing') || game.legs < legs.length)
                yield { kind: 'bao', x: bao.x, z: bao.z, ...talk };
            else yield { kind: 'kien', x: kien.x, z: kien.z, ...talk };
        }
        if (stage === 'first' && !judged.has('drink') && !drinks)
            yield {
                kind: 'water',
                x: TABLE.x,
                z: TABLE.z + 0.9,
                y: 1,
                tells: true,
                word: { en: 'Drink some water', vi: 'Uống nước' },
            };
        if (stage === 'second' && !rung)
            yield {
                kind: 'bell',
                x: BELL.x,
                z: BELL.z + 0.4,
                y: 1.5,
                tells: true,
                word: { en: 'Ring the bell', vi: 'Bấm chuông' },
            };
    }
    function act({ kind }: Near) {
        if (kind === 'hanh') ask('coach');
        else if (kind === 'kien') ask('win');
        else if (kind === 'bao') {
            if (game.solved.includes('climbing')) shareOut();
            else ask('climbing');
        } else if (kind === 'water') {
            drinks = 1.3;
            effect('gulp', you);
            settle('drink', true);
        } else {
            rung = true;
            rang = 0;
            effect('bell', BELL);
            if (judged.has('bell')) desk.why('right', results.bell.right);
            else settle('bell', true);
        }
    }
    function ask(id: AskId) {
        desk.ask(asks[id], ({ right }) => {
            if (!right) return;
            change({ solved: [...game.solved, id] });
            if (id === 'climbing') desk.play('said', shareOut);
            if (id === 'win')
                desk.play('said', () => {
                    change({ stage: 'first' });
                    walk.put(LINE, Math.PI / 2);
                    emit({ type: 'tune' });
                    effect('whistle', kien);
                    call('sheep');
                });
            if (id === 'talk') {
                effect('cheer', bao);
                desk.play(0.5, () => relay.go());
            }
            if (id === 'flag') desk.play(1.2, finish);
        });
    }
    /** Bao tells what he can do, and then you say who runs what. */
    function shareOut() {
        desk.hear(tale);
        desk.play('said', next);
        function next() {
            const leg = legs[game.legs];
            if (!leg) {
                desk.reveal(tale.id);
                desk.play(2.5, () => desk.hush());
                return;
            }
            desk.choose(leg, () => {
                change({ legs: game.legs + 1 });
                desk.play(1.6, next);
            });
        }
    }

    /* The race */

    function call(id: OrderId) {
        now = id;
        wrong = 0;
        desk.hear(orders[id]);
    }
    /** An order is over. It is written down now, and the reason comes with it. */
    function settle(id: OrderId, right: boolean) {
        if (judged.has(id)) return;
        judged.add(id);
        desk.reveal(id);
        desk.why(
            right ? 'right' : 'wrong',
            results[id][right ? 'right' : 'wrong'],
        );
        emit({ type: 'answer', right });
        if (!right)
            change({
                wrong: [...game.wrong, id],
                missed: count(game.missed, `order ${id}`),
            });
    }
    const brake = (pace: number, left: number) => {
        slow = { pace, left };
    };

    function first(keys: Keys, dt: number) {
        if (now === 'sheep') {
            if (within(SHEEP, you)) {
                wrong = you.speed < 1 ? wrong + dt : 0;
                if (wrong > 0.45 && !judged.has('sheep')) {
                    settle('sheep', false);
                    brake(0.3, 2.2);
                    effect('baa', you);
                }
            }
            if (you.x > SHEEP[1]) {
                settle('sheep', true);
                call('wet');
            }
        } else if (now === 'wet') {
            if (within(WET, you)) {
                wrong = keys.run && you.speed > 3 ? wrong + dt : 0;
                if (wrong > 0.25 && !judged.has('wet')) {
                    settle('wet', false);
                    spins = 1.3;
                    effect('whoosh', you);
                }
            }
            if (you.x > WET[1]) {
                settle('wet', true);
                call('drink');
            }
        } else if (now === 'drink' && you.x > PAST) {
            if (!judged.has('drink')) brake(0.5, 4);
            settle('drink', false);
            now = undefined;
        }
        if (
            within(POOL, you) &&
            you.speed > 0.5 &&
            Math.floor(you.stride / Math.PI) % 2
        ) {
            // Only now and then, or it would roar.
            if (wrong <= 0) effect('splash', you);
            wrong = 0.5;
        } else if (within(POOL, you)) wrong = 0;
        if (away(you, TAG) > 0.7 || you.z < POOL[3]) return;
        desk.hush();
        change({ stage: 'bao' });
        effect('clack', you);
        relay.begin();
        desk.why('hint', notes.climb);
    }

    const places = () =>
        order(game.round).map((id, i) => ({ id, area: SLOTS[i] })) as {
            id: 'ropes' | 'belt';
            area: Area;
        }[];
    function second(dt: number) {
        for (const [i, { id, area }] of places().entries()) {
            if (id === 'ropes') {
                const hit = ropesIn(area).some(
                    ({ x, z0, z1 }) =>
                        Math.abs(you.x - x) < 0.16 &&
                        you.z > z0 &&
                        you.z < z1 &&
                        you.air < 0.5,
                );
                if (hit && !judged.has('ropes')) {
                    settle('ropes', false);
                    brake(0.12, 2.2);
                    effect('bell', you);
                }
            } else if (within(beltIn(area), you) && you.air === 0) {
                you.x = Math.min(SLOTS[i][1] + 0.3, you.x + 2.7 * dt);
                wrong += dt;
                if (wrong > 0.55 && !judged.has('belt')) {
                    settle('belt', false);
                    effect('scrape', you);
                }
            }
            if (now === id && you.x < area[0]) {
                settle(id, true);
                call(places()[i + 1]?.id ?? 'bell');
            }
        }
        // Around the corner without the bell
        if (!rung && !scolded && you.x < 5.4 && you.z < 14.4) {
            scolded = true;
            settle('bell', false);
            effect('wrong', you);
        }
        if (!rung || you.z > GATE[2] - 0.5 || you.x > 5.8) return;
        desk.hush();
        now = undefined;
        change({ stage: 'flag' });
        Object.assign(bao, { ...LAST, face: 0, y: 0 });
        flag();
    }
    function flag() {
        if (game.solved.includes('flag')) finish();
        else ask('flag');
    }
    function finish() {
        sprint = game.wrong.length > MAY ? 'lost' : 'won';
        his = Math.max(his, sprint === 'lost' ? 0.985 : 0.9);
    }
    function touched() {
        if (sprint === 'lost') {
            sprint = undefined;
            effect('whistle', kien);
            telling = true;
            desk.play([said.again], () => {
                telling = false;
                emit({ type: 'cut' });
                judged = new Set();
                rung = false;
                scolded = false;
                his = 0.52;
                change({ stage: 'second', round: game.round + 1, wrong: [] });
                walk.put(SECOND, -Math.PI / 2);
                Object.assign(bao, { ...LAST, face: 0 });
                desk.why('hint', notes.lost);
                call(order(game.round)[0]);
            });
            return;
        }
        sprint = undefined;
        effect('cheer', bao);
        telling = true;
        change({ stage: 'won' });
        prize();
    }
    /** The key, the radio, and the door of the tower. */
    function prize() {
        telling = true;
        emit({ type: 'tune' });
        desk.play(
            [said.won],
            [said.key],
            [said.radio],
            () => {
                emit({ type: 'cut' });
                hook = true;
                walk.put(DOOR, Math.PI);
                effect('clack', DOOR);
            },
            1.2,
            [said.hm],
            () => {
                opened = true;
                effect('door', DOOR);
                effect('storm', DOOR);
            },
            3.2,
            () => {
                change({ stage: 'done' });
                emit({ type: 'over' });
            },
        );
    }

    /* The others */

    const mine = () => {
        const { stage } = game;
        if (stage === 'first')
            return you.x > 33.8 && you.z > 8.4 ? share(you, 1) : share(you, 0);
        if (stage === 'bao')
            return bao.x > 34.6 ? share(bao, 1) : share(bao, 2);
        if (stage === 'second')
            return you.x < 5.8 && you.z < 14.8 ? share(you, 3) : share(you, 2);
        return stage === 'flag' ? share(sprint ? bao : you, 3) : 0;
    };
    function moveKien(dt: number) {
        const { stage } = game;
        if (stage === 'team') return lookAt(kien, you, dt);
        if (hook) {
            Object.assign(kien, { x: DOOR.x - 1.5, z: DOOR.z + 0.5, y: 0 });
            return lookAt(kien, you, dt);
        }
        if (stage === 'won') {
            const to = { x: 4.9, z: 7.3 };
            if (away(kien, to) > 0.15) walkTo(kien, to, 2.4, dt);
            else lookAt(kien, you, dt);
            return;
        }
        // Like a clock, and never out of sight: he waits for no one, but he looks left and right.
        const ahead = game.wrong.length > MAY ? 0.05 : -0.012;
        const gap = mine() + ahead - his;
        const pace = timed ? 0.042 : 0.03;
        const most = sprint === 'won' ? 0.965 : sprint === 'lost' ? 1 : 0.94;
        if (!desk.asking || gap > 0)
            his += pace * dt * Math.max(0, Math.min(2.2, 1 + gap * 12));
        his = Math.min(most, his);
        const to = spotAt(HIS, his);
        if (away(kien, to) < 0.06) return stand(kien, dt);
        kien.face += wrap(angle(kien, to) - kien.face) * ease(12, dt);
        const far = away(kien, to);
        kien.x = to.x;
        kien.z = to.z;
        kien.stride += far * 3.4;
        kien.pace += (1 - kien.pace) * ease(12, dt);
        kien.run = true;
    }
    function moveOthers(dt: number) {
        const { stage } = game;
        if (stage === 'team') lookAt(hanh, you, dt);
        else if (stage === 'won' && !hook) {
            const to = { x: 5, z: 9 };
            if (away(hanh, to) > 0.15) walkTo(hanh, to, 3, dt);
            else lookAt(hanh, you, dt);
        } else if (hook)
            Object.assign(hanh, { x: DOOR.x + 2, z: DOOR.z + 0.9 });
        else if (away(hanh, COACH) > 0.15) walkTo(hanh, COACH, 3, dt);
        else lookAt(hanh, stage === 'bao' ? bao : you, dt, 1.5);

        if (stage === 'team') lookAt(bao, you, dt);
        else if (stage === 'first') {
            Object.assign(bao, TAGGED);
            lookAt(bao, you, dt);
        } else if (stage === 'second') {
            if (away(bao, LAST) > 0.2 && you.x < 20)
                Object.assign(bao, { ...LAST, y: 0 });
            else lookAt(bao, you, dt);
        } else if (stage === 'flag') {
            if (!sprint) lookAt(bao, you, dt);
            else if (
                walkTo(
                    bao,
                    { x: FLAG.x, z: FLAG.z + 0.5 },
                    sprint === 'lost' ? 2.2 : 4,
                    dt,
                )
            )
                touched();
        } else if (hook)
            Object.assign(bao, { x: DOOR.x + 1.2, z: DOOR.z + 1.2 });
        else if (stage === 'won') lookAt(bao, you, dt);

        const crowd =
            slow.left > 0 && game.wrong.includes('sheep') && within(SHEEP, you);
        sheep.forEach((each, i) => {
            const to = crowd
                ? {
                      x: you.x + Math.sin(i * 1.05) * 0.75,
                      z: you.z + Math.cos(i * 1.05) * 0.75,
                  }
                : FLOCK[i];
            const there = trot(each, to, crowd ? 3.4 : 1.2, dt);
            each.eats = there && !crowd && i % 2 === 0;
        });
    }

    /* The page was loaded again: everybody where they belong */
    if (game.stage === 'first') desk.play(0.6, () => call('sheep'));
    if (game.stage === 'bao') relay.begin();
    if (game.stage === 'second')
        desk.play(0.6, () => call(order(game.round)[0]));
    if (game.stage === 'flag') {
        Object.assign(bao, { ...LAST });
        desk.play(0.6, flag);
    }
    if (game.stage === 'won') {
        Object.assign(bao, { x: FLAG.x, z: FLAG.z + 0.5 });
        walk.put({ x: 3.6, z: 8.4 }, Math.PI);
        desk.play(0.6, prize);
        telling = true;
    }
    his = {
        team: 0,
        first: 0,
        bao: 0.42,
        second: 0.55,
        flag: 0.9,
        won: 0.96,
        done: 1,
    }[game.stage];
    if (game.stage !== 'team') Object.assign(kien, spotAt(HIS, his));
    if (game.legs === legs.length) desk.reveal(tale.id);

    /* The camera goes with Bao as it goes with Bu */
    const from = { x: 0, y: 0, z: 0 };
    const at = { x: 0, y: 0, z: 0 };
    const withBao = { still: { from, at } };
    function watchBao() {
        if (relay.phase === 'climbs' && game.stage === 'bao') {
            // From the other side: the wall would hide him.
            Object.assign(at, { x: WALL_X, y: 1.25, z: 12.7 });
            Object.assign(from, { x: WALL_X + 2.4, y: 4, z: 6.3 });
            return withBao;
        }
        const far = VIEW.zoom * 1.02;
        const flat = Math.cos(VIEW.pitch) * far;
        Object.assign(at, {
            x: bao.x - 0.4,
            y: 0.8 + Math.max(0, bao.y) * 0.5,
            z: bao.z + 0.3,
        });
        Object.assign(from, {
            x: at.x + Math.sin(VIEW.yaw) * flat,
            y: at.y + Math.sin(VIEW.pitch) * far,
            z: at.z + Math.cos(VIEW.yaw) * flat,
        });
        return withBao;
    }
    const races = () => ['first', 'bao', 'second', 'flag'].includes(game.stage);

    return {
        walk,
        you,
        desk,
        kien,
        hanh,
        bao,
        sheep,
        relay,
        get game() {
            return game;
        },
        get places() {
            return places();
        },
        get rung() {
            return rung;
        },
        get rang() {
            return rang;
        },
        get spins() {
            return spins;
        },
        get drinks() {
            return drinks;
        },
        get opened() {
            return opened;
        },
        get races() {
            return races();
        },
        /** Bu goes west in the place where left and right count. */
        get sides() {
            return game.stage === 'second' && now === 'belt';
        },
        get hook() {
            return hook;
        },
        get share() {
            return { mine: mine(), his };
        },
        /** What Space does for Bao right now. */
        get space(): Text | undefined {
            if (game.stage !== 'bao' || desk.asking) return;
            if (relay.phase === 'climbs') return notes.climb;
            return relay.phase === 'hops' ? notes.hop : undefined;
        },
        timed(on: boolean) {
            timed = on;
        },

        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            const { stage } = game;
            if (stage !== 'done') game = { ...game, time: game.time + time };
            desk.step(time);
            rang += time;
            if (!greeted && stage === 'team') {
                greeted = true;
                if (!game.solved.length) {
                    telling = true;
                    desk.play(
                        0.6,
                        () => desk.say([said.rule], HORN),
                        'said',
                        [said.hands],
                        [said.prize],
                        () => {
                            telling = false;
                        },
                    );
                }
            }
            if (slow.left > 0) slow.left -= time;
            const stuck = spins > 0 || drinks > 0;
            spins = Math.max(0, spins - time);
            drinks = Math.max(0, drinks - time);
            const still =
                !!desk.asking ||
                !!desk.choosing ||
                telling ||
                stuck ||
                stage === 'bao' ||
                !!sprint ||
                stage === 'done';
            const given = still
                ? { ...keys, x: 0, z: 0, jump: false, run: false, use: false }
                : keys;
            const pace =
                (slow.left > 0 ? slow.pace : 1) *
                (races() && desk.talking && desk.heard ? LISTENS : 1) *
                (stage === 'first' && within(POOL, you) ? 0.55 : 1);
            walk.step(given, time, pace);
            if (spins > 0) you.face += time * 14;
            if (stage === 'first' && !stuck) first(keys, time);
            if (stage === 'second') second(time);
            if (stage === 'bao') relay.step(keys.jump, time);
            moveKien(time);
            moveOthers(time);
            walk.look();
        },

        // What the street reads
        get quest(): Text {
            return {
                en: 'The key of the tower is the prize',
                vi: 'Giải thưởng là chìa khoá tháp phát thanh',
            };
        },
        get goal(): Text | undefined {
            const { stage, solved, legs: n, wrong: bad } = game;
            if (stage === 'done' || stage === 'won' || telling) return;
            if (stage === 'team') {
                if (!solved.includes('coach'))
                    return {
                        en: 'Get a team together: invite Hanh · 0/3',
                        vi: 'Lập đội: mời Hạnh · 0/3',
                    };
                if (!solved.includes('climbing'))
                    return {
                        en: 'Get a team together: ask Bao · 1/3',
                        vi: 'Lập đội: hỏi Bảo · 1/3',
                    };
                if (n < legs.length)
                    return {
                        en: 'Who runs which part? Listen to Bao · 2/3',
                        vi: 'Chia chặng cho đúng người: nghe Bảo kể · 2/3',
                    };
                return {
                    en: 'The team stands. Tell Mr. Kien what you want',
                    vi: 'Đủ đội rồi! Nói với chú Kiên là muốn thắng gì',
                };
            }
            if (sprint) return { en: 'Run, Bao!', vi: 'Chạy đi, Bảo!' };
            if (stage === 'bao')
                return relay.phase === 'chats'
                    ? { en: 'Bao has stopped!', vi: 'Bảo đứng lại rồi!' }
                    : {
                          en: 'Help Bao over his part',
                          vi: 'Giúp Bảo qua chặng của bạn ấy',
                      };
            if (stage === 'flag')
                return {
                    en: 'The last metres: send Bao to the flag',
                    vi: 'Mấy mét cuối: dặn Bảo rồi cho bạn ấy chạy',
                };
            return {
                en: `Run, and do what Hanh says · mistakes ${bad.length}, one is allowed`,
                vi: `Chạy và làm theo lời Hạnh · sai ${bad.length}, được sai một lần`,
            };
        },
        get mark(): Point | undefined {
            const { stage, solved } = game;
            if (telling || desk.asking || desk.choosing) return;
            const over = ({ x, z }: Spot) => ({ x, z, y: 1.75 });
            if (stage === 'team') {
                if (!solved.includes('coach')) return over(hanh);
                return solved.includes('climbing') && game.legs === legs.length
                    ? over(kien)
                    : over(bao);
            }
            if (stage === 'first')
                return you.x < 33.5
                    ? { x: 36, y: 0.6, z: 7 }
                    : { ...TAG, y: 0.8 };
            if (stage !== 'second') return;
            if (scolded && !rung) return { ...BELL, y: 1.8 };
            return you.x > 5.6
                ? { x: 3.6, y: 0.6, z: 16.4 }
                : { x: 3.4, y: 0.6, z: 11.4 };
        },
        get busy() {
            return (
                !!desk.asking ||
                !!desk.choosing ||
                telling ||
                game.stage === 'bao' ||
                !!sprint
            );
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'team' && !game.solved.length;
        },
        get shot(): Run['shot'] {
            if (hook) return { still: HOOK };
            const { stage } = game;
            if (stage === 'bao' || sprint) return watchBao();
            if (stage === 'won') return { talk: kien };
            if (desk.asking)
                return {
                    talk:
                        desk.asking.id === 'coach'
                            ? hanh
                            : desk.asking.id === 'win'
                              ? kien
                              : bao,
                };
            if (stage === 'team') return { zoom: 0.95 };
            return { zoom: 1.2 };
        },
        get tune() {
            return races() ? 'race' : 'morning';
        },
        talks: (on: boolean) => desk.talks(on),
        nudge: () => (game.stage === 'team' ? nudges.team : nudges.race),
        save: () => store.save(game),
        probe: () => ({
            game,
            speed: you.speed,
            now,
            judged: [...judged],
            rung,
            spins,
            drinks,
            his,
            mine: mine(),
            phase: relay.phase,
            up: relay.climbed,
            on: relay.on,
            beat: relay.clock,
            bao: [bao.x, bao.z],
            sprint,
            asking: desk.asking?.id,
            choosing: desk.choosing?.choice.id,
            heard: desk.heard?.id,
            reason: desk.reason?.text.en,
            plays: desk.plays,
            talking: desk.talking,
            telling,
            hook,
        }),
    };
}
