/** The first morning, frame by frame. Knows nothing of drawing, sound or React. */
import type { MoodLight } from '@/features/town/engine/sky';
import type { Input } from '@/features/town/engine/player';
import type { Text } from '../../../../data/types';
import type { Run, Target } from '../../../../street/chapter';
import {
    lookAt,
    person,
    stand,
    turnTo,
    walkTo,
    type Person,
} from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { away, within, type Spot } from '../../../../street/logic/spot';
import { count, createDesk, type DeskEvent } from '../../place/desk';
import { backTo, dry, stroll, trot, type Stroller } from '../../place/move';
import type { Sheep } from '../../place/people';
import {
    BELL,
    BRIDGE,
    GRASS,
    MAST,
    RED,
    STAND,
    TOWER,
} from '../../place/spots';
import {
    BAO,
    BEGINS,
    ENDS,
    EXITS,
    HANH,
    HOOK,
    KIEN,
    KIEN_TOWER,
    LEAD,
    map,
    POSTS,
    START,
} from '../data/map';
import {
    asks,
    faults,
    nudges,
    passed,
    rules,
    said,
    withUmbrella,
    YARDS,
    type AskId,
    type Fault,
} from '../data/talk';
import { flat, heightAt, move as moveBridge } from '../logic/bridge';
import { LEADS, store, type Game } from '../logic/game';
import { tick, watch } from '../logic/watch';

/** Five hops with him, for everybody who was caught. */
const HOPS = 5;
/** Seconds between two rings, how long one lasts, and how long you may still move. */
export const RING = { every: 4.4, lasts: 1.9, grace: 0.6 };
/** So long it is quiet once you are in front of it. */
const QUIET = -0.8;
const NIGHT: MoodLight = {
    sky: '#2b2350',
    ambient: '#8f86d8',
    ambientPower: 0.5,
    sun: '#98a6ff',
    sunPower: 0.2,
    sunAt: [6, 16, 11],
    lamp: 1,
    stars: 1,
    paint: '#8f8cc8',
};
const night = { mood: NIGHT };

type Keys = Input & { hold?: boolean };
type Near = Target & { kind: 'kien' | 'bao' | 'hanh' | 'stand' | 'speaker' };
export type WalkRun = ReturnType<typeof createRun>;

const WAYS: readonly (readonly Spot[])[] = [
    [
        { x: 15, z: 3.4 },
        { x: 20, z: 3.6 },
    ],
    [
        { x: 24, z: -2.9 },
        { x: 31, z: -2 },
    ],
    [
        { x: 36.6, z: 3.4 },
        { x: 31.4, z: 3.1 },
    ],
    [
        { x: 49, z: 2.6 },
        { x: 57, z: 3.4 },
    ],
    [
        { x: -8.6, z: -0.6 },
        { x: -6.4, z: 2.3 },
    ],
];

export function createRun(
    start: Game,
    emit: (event: DeskEvent) => void,
    random: () => number = Math.random,
) {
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

    /* Bu */
    let back = false;
    /** The way Bu goes, whatever way it looks. */
    let way = 1.5;
    let umbrella = false;
    let hops: number | undefined;
    let inAir = false;

    /* The rules */
    /** Rules that were read out: only those count. */
    let read = 0;
    let eyes = watch();
    let fault: Fault | undefined;
    /** How often each fault was caught in this visit. */
    const again: Partial<Record<Fault | 'umbrella', number>> = {};
    let ring = QUIET;
    let bridge = flat();

    /* The others */
    const kien = person({ ...KIEN, face: 0.9 });
    const bao = person({ ...BAO, face: -0.6 });
    const hanh = person({ ...HANH, face: 1.2 });
    /** What Bao does with his umbrella. */
    let held: 'holds' | 'thrown' | 'down' = game.solved.includes('umbrella')
        ? 'down'
        : 'holds';
    let onGrass = 0;
    let thrown = 0;
    let lead = 0;
    const others: Stroller[] = WAYS.map((stops, i) => ({
        who: person({ ...stops[0], face: 0 }),
        way: stops,
        next: 1,
        wait: i * 0.7,
    }));
    let hook: 'night' | 'morning' | undefined;
    const sheep: Sheep[] = [];
    let telling = false;

    const atYard = () => BEGINS[Math.min(game.yard, YARDS - 1)];
    const begins = (): Spot =>
        game.stage === 'ask'
            ? START
            : game.stage === 'yards' || game.stage === 'final'
              ? game.yard === YARDS
                  ? { x: 48, z: 0.6 }
                  : atYard()
              : game.stage === 'help'
                ? game.solved.includes('umbrella')
                    ? { x: 24.4, z: 2.2 }
                    : { x: 47.6, z: 0.6 }
                : { x: 21.6, z: 1.4 };

    const ground = map.place.groundAt;
    const walk = createWalker<Near>(
        {
            ...map,
            place: {
                ...map.place,
                groundAt: (x, z) => Math.max(ground(x, z), heightAt(bridge, x)),
            },
        },
        emit,
        { at: begins(), targets, act },
    );
    const { you } = walk;
    you.face = way;

    function* targets(): Generator<Near> {
        if (telling || hops !== undefined || desk.asking) return;
        const { stage, solved } = game;
        if (stage === 'ask' || (stage === 'final' && game.yard === YARDS))
            yield {
                kind: 'kien',
                x: kien.x,
                z: kien.z,
                y: 1.4,
                over: 0.4,
                word: 'talk',
                tells: true,
            };
        if (stage === 'help') {
            const first = !solved.includes('umbrella');
            const friend = first ? bao : hanh;
            yield {
                kind: first ? 'bao' : 'hanh',
                x: friend.x,
                z: friend.z,
                y: 1.4,
                over: 0.4,
                word: 'talk',
                tells: true,
            };
        }
        if (stage === 'yards' && game.yard === 2)
            yield {
                kind: 'stand',
                ...STAND,
                y: 1.1,
                over: 0.2,
                tells: true,
                word: umbrella
                    ? { en: 'Put the umbrella back', vi: 'Trả ô lại' }
                    : { en: 'Take an umbrella', vi: 'Lấy một cái ô' },
            };
    }
    function act({ kind }: Near) {
        if (kind === 'stand') {
            umbrella = !umbrella;
            emit({ type: 'effect', name: 'rustle', at: you });
            if (umbrella && !again.umbrella) {
                again.umbrella = 1;
                desk.why('hint', withUmbrella);
            }
            return;
        }
        if (kind === 'kien' && game.stage === 'ask') {
            if (game.solved.includes('backwards')) ask('run');
            else desk.play([said.hello], () => ask('backwards'));
        } else if (kind === 'kien') finale();
        else ask(kind === 'bao' ? 'umbrella' : 'grass');
    }

    const change = (to: Partial<Game>) => {
        game = { ...game, ...to };
        save();
    };
    function ask(id: AskId) {
        desk.ask(asks[id], ({ right, text }) => {
            if (!right) {
                if (id === 'umbrella' && text.includes("mustn't")) {
                    held = 'thrown';
                    thrown = 4.5;
                    emit({ type: 'effect', name: 'whistle', at: kien });
                }
                if (id === 'grass' && text.includes("don't have to")) {
                    onGrass = 4;
                    emit({ type: 'effect', name: 'whistle', at: kien });
                }
                return;
            }
            change({ solved: [...game.solved, id] });
            if (id === 'backwards') desk.play('said', () => ask('run'));
            if (id === 'run')
                desk.play('said', () => {
                    change({ stage: 'yards', yard: 0 });
                    readOut();
                });
            if (id === 'umbrella') {
                held = 'down';
                thrown = 0;
            }
            if (id === 'grass') {
                onGrass = 0;
                desk.play('said', [said.training], () => {
                    change({ stage: 'final', yard: 0, caught: 0 });
                    desk.hush();
                });
            }
        });
    }

    /** The loudspeaker reads the rule of the yard you are in. */
    function readOut() {
        const rule = rules[game.yard];
        if (!rule) return;
        read = game.yard + 1;
        desk.hear(rule);
        eyes = watch(6);
        ring = QUIET;
        if (game.yard === 0) desk.play('said', [said.drum]);
    }

    /** What is wrong right now. */
    function wrongNow(): Fault | undefined {
        const moves = you.speed > 0.5;
        const counts = (i: number) => game.stage === 'final' || read > i;
        if (you.speed > 3 && you.x < BRIDGE[0] + 0.1 && you.x > 0.2)
            return 'run';
        if (counts(0) && within(RED, you) && moves && !back) return 'red';
        if (counts(1) && within(GRASS, you) && you.air === 0) return 'grass';
        if (counts(3) && ring > RING.grace && ring < RING.lasts && moves)
            return 'bell';
    }

    function catchYou(what: Fault) {
        fault = what;
        again[what] = (again[what] ?? 0) + 1;
        hops = HOPS;
        change({
            missed: count(game.missed, `rule ${what}`),
            caught: game.caught + Number(game.stage === 'final'),
        });
        emit({ type: 'effect', name: 'whistle', at: kien });
        desk.say([said.caught]);
    }
    function explain(what: Fault) {
        const times = again[what] ?? 1;
        const { first, then } = faults[what];
        desk.why('wrong', times > 1 ? then : first);
        const i = ['red', 'grass', 'umbrella', 'bell', 'bridge'].indexOf(what);
        // After the third time it is written down.
        if (i >= 0 && times > 2) desk.reveal(rules[i].id);
    }
    function hop(keys: Keys, dt: number) {
        walk.step({ x: 0, z: 0, run: false, use: false, jump: keys.jump }, dt);
        kien.air = you.air;
        if (inAir && you.air === 0) {
            hops!--;
            emit({ type: 'effect', name: 'hop', at: you });
        }
        inAir = you.air > 0;
        if (hops! > 0) return;
        hops = undefined;
        kien.air = 0;
        inAir = false;
        emit({ type: 'cut' });
        const { x, z } = atYard();
        umbrella = false;
        walk.put({ x, z }, back ? 1.5 + Math.PI : 1.5);
        way = 1.5;
        eyes = watch(6);
        ring = QUIET;
        bridge = flat();
        explain(fault!);
        if (game.stage === 'yards') desk.again();
    }

    function pass() {
        const rule = rules[game.yard];
        umbrella = false;
        if (game.stage === 'yards') {
            desk.reveal(rule.id);
            desk.why('right', passed[rule.id]);
            emit({ type: 'note', text: { en: rule.en, vi: rule.vi } });
        }
        change({ yard: game.yard + 1 });
        if (game.yard < YARDS) {
            if (game.stage === 'yards') readOut();
            else ring = QUIET;
        } else if (game.stage === 'yards') {
            change({ stage: 'help' });
            desk.hush();
        }
    }

    function onBridge(dt: number) {
        const counts =
            game.stage === 'final' ||
            (game.stage === 'yards' && read === YARDS);
        const on = you.x > BRIDGE[0] + 0.35 && you.x < BRIDGE[1] - 0.1;
        if (!counts && bridge.phase === 'down') return;
        const high = heightAt(bridge, you.x);
        const {
            bridge: next,
            starts,
            slides,
        } = moveBridge(bridge, on && counts, dt);
        bridge = next;
        if (starts) emit({ type: 'effect', name: 'bridge', at: you });
        if (!slides) {
            // Down from the edge, with a little jump.
            if (you.x >= BRIDGE[1] - 0.1 && you.y > 0.5)
                Object.assign(you, { air: high || you.y, y: 0 });
            return;
        }
        if (you.x > BRIDGE[0] + 0.5) you.x -= 6.5 * dt;
        else {
            you.x = BRIDGE[0] - 0.4;
            again.bridge = (again.bridge ?? 0) + 1;
            change({ missed: count(game.missed, 'rule bridge') });
            explain('bridge');
        }
    }

    function follow(dt: number) {
        const inBell = game.yard === 3 && you.x > BEGINS[3].x + 0.6;
        if ((game.stage === 'final' || read > 3) && inBell) {
            const before = ring;
            ring += dt;
            if (before < 0 && ring >= 0)
                emit({ type: 'effect', name: 'bell', at: BELL });
            if (before < 0.9 && ring >= 0.9)
                emit({ type: 'effect', name: 'bell', at: BELL });
            if (ring > RING.lasts) ring = RING.lasts - RING.every;
        }
        const now = wrongNow();
        // His eyes stay where they are while he walks.
        const { watch: next, caught } = tick(eyes, !!now, dt, random);
        eyes = next;
        if (now) fault = now;
        if (caught && fault) return catchYou(fault);
        onBridge(dt);
        if (
            // First he has to have a word with you.
            !eyes.sure &&
            game.yard < YARDS &&
            you.x > ENDS[game.yard] &&
            you.y < 0.2
        )
            pass();
    }

    /** Mr. Kien goes along with you, and then does what his eyes do. */
    function moveKien(dt: number) {
        const { stage, yard, solved } = game;
        if (hops !== undefined) return lookAt(kien, you, dt);
        const to: Spot =
            stage === 'ask'
                ? KIEN
                : stage === 'help'
                  ? solved.includes('umbrella')
                      ? { x: 2.7, z: -2.6 }
                      : { x: 29.4, z: -1.6 }
                  : yard === YARDS || stage === 'done'
                    ? KIEN_TOWER
                    : POSTS[yard];
        if (away(kien, to) > 0.1) {
            walkTo(kien, dry(kien, to), 4.2, dt);
            return;
        }
        if (stage === 'ask' || stage === 'help' || yard === YARDS)
            return lookAt(kien, you, dt);
        if (eyes.look === 'looks') lookAt(kien, you, dt, 1.4);
        else {
            turnTo(kien, eyes.look === 'writes' ? Math.PI - 0.3 : 1.9, 8, dt);
            stand(kien, dt);
        }
    }

    /** She shows how it is done, a few steps before you. */
    function goFirst(dt: number) {
        const to = LEAD[lead];
        if (!to) return stand(hanh, dt);
        const ahead = hanh.x - you.x;
        const rings = ring > 0 && ring < RING.lasts;
        if (ahead > 3.6 || (rings && hanh.x > ENDS[2])) return stand(hanh, dt);
        const red = hanh.x > RED[0] - 0.3 && hanh.x < RED[1];
        const fast = hanh.x > BRIDGE[0] && hanh.x < BRIDGE[1];
        const there =
            red && lead > 0
                ? backTo(hanh, to, 2.3, dt)
                : walkTo(hanh, to, fast ? 5 : 2.5, dt);
        hanh.y = heightAt(bridge, hanh.x);
        if (there) lead++;
    }
    const leads = () => game.stage === 'final' && game.caught >= LEADS;
    function moveFriends(dt: number) {
        if (thrown > 0) {
            thrown -= dt;
            if (thrown <= 0) held = 'holds';
        }
        if (onGrass > 0) onGrass -= dt;
        lookAt(bao, you, dt);
        if (leads()) {
            if (lead === 0 && game.yard > 0) {
                // She waits where you are.
                lead = LEAD.findIndex(({ x }) => x > atYard().x);
                Object.assign(hanh, { x: atYard().x + 1.2, z: atYard().z });
            }
            goFirst(dt);
        } else if (onGrass > 0) walkTo(hanh, { x: 2.6, z: 2.9 }, 1.8, dt);
        else if (away(hanh, HANH) > 0.1 && game.stage === 'help')
            walkTo(hanh, HANH, 2, dt);
        else lookAt(hanh, you, dt);
        for (const one of others) stroll(one, hook !== 'morning', dt);
    }

    /** At the tower: who reads the rules? Then a day goes by, and the next morning comes. */
    function finale() {
        telling = true;
        desk.play(
            [said.nervous],
            [said.who],
            [said.locked],
            () => {
                hook = 'night';
                emit({ type: 'effect', name: 'whoosh', at: you });
            },
            1.6,
            () => {
                emit({ type: 'cut' });
                hook = 'morning';
                back = false;
                walk.put({ x: 21.6, z: 1.4 }, 0.6);
                way = 0.6;
                for (let i = 0; i < 12; i++)
                    sheep.push({
                        x: 31 + i * 0.9 + (i ? 3.5 : 0),
                        z: [0.2, -1.2, 1.1, 2.4][i % 4],
                        face: -Math.PI / 2,
                        stride: i,
                        pace: 1,
                    });
                emit({ type: 'effect', name: 'baa', at: you });
            },
            0.8,
            () => desk.say([said.sheep], { ...MAST, y: 5.2 }),
            'said',
            [said.enough],
            0.6,
            () => {
                change({ stage: 'done' });
                emit({ type: 'over' });
            },
        );
    }
    /** So many of them, and each has somewhere to be. */
    function moveSheep(dt: number) {
        sheep.forEach((each, i) => {
            const to = {
                x: 14.5 + (i % 6) * 2.1,
                z: [-1.4, 0.4, 2.2][i % 3] + (i > 5 ? 0.6 : 0),
            };
            const there = trot(each, to, i ? 2.6 : 2, dt);
            each.eats = there && i % 2 === 0;
        });
    }

    /* The page was loaded again: everybody where they belong */
    if (game.stage === 'done') {
        hook = 'morning';
        for (let i = 0; i < 12; i++)
            sheep.push({
                x: 14.5 + (i % 6) * 2.1,
                z: [-1.4, 0.4, 2.2][i % 3] + (i > 5 ? 0.6 : 0),
                face: i,
                stride: 0,
                pace: 0,
                eats: i % 2 === 0,
            });
    }
    for (const { id } of rules.slice(
        0,
        game.stage === 'yards' ? game.yard : YARDS,
    ))
        if (game.stage !== 'ask') desk.reveal(id);
    if (
        game.stage === 'yards' ||
        (game.stage === 'final' && game.yard < YARDS)
    ) {
        Object.assign(kien, POSTS[game.yard]);
        if (game.stage === 'yards') {
            read = game.yard;
            desk.play(0.8, readOut);
        }
    } else if (game.stage !== 'ask') Object.assign(kien, KIEN_TOWER);

    const arms: { shows: Spot } = { shows: { x: 0, z: 0 } };
    const goals = {
        ask: {
            en: 'Ask the man with the whistle about the rule of today',
            vi: 'Hỏi chú đeo còi về luật hôm nay',
        },
        friends: (n: number, who: Text): Text => ({
            en: `${who.en} · ${n}/2`,
            vi: `${who.vi} · ${n}/2`,
        }),
    };

    const run = {
        walk,
        you,
        desk,
        kien,
        bao,
        hanh,
        others,
        sheep,
        get game() {
            return game;
        },
        get eyes() {
            return eyes;
        },
        /** He follows you with his eyes now. */
        get watched() {
            return (
                (game.stage === 'yards' || game.stage === 'final') &&
                game.yard < YARDS &&
                hops === undefined
            );
        },
        get back() {
            return back;
        },
        /** Q: Bu turns its back to where it goes. */
        turn() {
            if (game.stage === 'ask' || run.busy) return;
            back = !back;
            you.face = back ? way + Math.PI : way;
            emit({ type: 'effect', name: 'whoosh', at: you });
        },
        get umbrella() {
            return umbrella;
        },
        get baoHolds() {
            return held;
        },
        get hops() {
            return hops;
        },
        get bridge() {
            return bridge;
        },
        /** Seconds since the bell began to ring. Below zero it is quiet. */
        get ring() {
            return ring;
        },
        get hook() {
            return hook;
        },
        /** How many rules are on the list. */
        get listed() {
            if (game.stage === 'ask' || game.stage === 'done') return 0;
            return game.stage === 'yards' ? game.yard : YARDS;
        },

        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            const { stage } = game;
            if (stage !== 'done') game = { ...game, time: game.time + time };
            desk.step(time);
            if (hops !== undefined) hop(keys, time);
            else {
                const still = desk.asking || telling || stage === 'done';
                const given = still
                    ? {
                          ...keys,
                          x: 0,
                          z: 0,
                          jump: false,
                          run: false,
                          use: false,
                      }
                    : keys;
                you.face = way;
                walk.step(
                    given,
                    time,
                    (back ? 0.9 : 1) * (umbrella ? 0.34 : 1),
                );
                way = you.face;
                if (back) you.face = way + Math.PI;
                if ((stage === 'yards' || stage === 'final') && !still)
                    follow(time);
                else if (bridge.phase !== 'down')
                    bridge = moveBridge(bridge, false, time).bridge;
            }
            moveKien(time);
            moveFriends(time);
            if (sheep.length) moveSheep(time);
            walk.look();
        },

        // What the street reads
        get quest(): Text {
            return {
                en: 'Who makes these strange rules?',
                vi: 'Ai đặt ra mấy luật lạ này?',
            };
        },
        get goal(): Text | undefined {
            const { stage, yard, solved } = game;
            if (stage === 'done' || telling) return;
            if (hops !== undefined)
                return {
                    en: 'Hop with Mr. Kien: press Space',
                    vi: 'Nhảy cùng chú Kiên: bấm Space',
                };
            if (stage === 'ask') return goals.ask;
            if (stage === 'yards')
                return {
                    en: `Hear the rule, then cross yard ${yard + 1} the right way · ${yard}/5`,
                    vi: `Nghe luật rồi qua sân ${yard + 1} cho đúng · ${yard}/5`,
                };
            if (stage === 'help')
                return solved.includes('umbrella')
                    ? goals.friends(1, {
                          en: 'Back at the pier Hanh is about to cut across the grass. Stop her',
                          vi: 'Gần bến, Hạnh sắp cắt qua cỏ. Ra ngăn bạn ấy',
                      })
                    : goals.friends(0, {
                          en: 'Bao is tired. He drags an umbrella through the sun. Help him',
                          vi: 'Bảo ôm cái ô to giữa trời nắng, mệt lả. Ra giúp bạn ấy',
                      });
            return yard === YARDS
                ? {
                      en: 'Ask Mr. Kien who reads the rules',
                      vi: 'Hỏi chú Kiên xem ai đọc luật',
                  }
                : {
                      en: `To the tower, with all five rules in mind · ${yard}/5`,
                      vi: `Ra tháp tìm người đọc luật, nhớ đủ năm luật · ${yard}/5`,
                  };
        },
        get mark() {
            const { stage, yard, solved } = game;
            if (telling || hops !== undefined) return;
            const over = ({ x, z }: Person) => ({ x, z, y: 1.75 });
            if (stage === 'ask') return over(kien);
            if (stage === 'help')
                return over(solved.includes('umbrella') ? hanh : bao);
            if (stage === 'done') return;
            return yard === YARDS ? over(kien) : { ...EXITS[yard], y: 0.7 };
        },
        get busy() {
            return !!desk.asking || telling || hops !== undefined;
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'ask' && !game.solved.length;
        },
        get shot(): Run['shot'] {
            if (hook === 'morning') return { still: HOOK };
            if (telling) return { talk: kien };
            if (desk.asking) {
                const { stage, solved } = game;
                return {
                    talk:
                        stage === 'ask'
                            ? kien
                            : solved.includes('umbrella')
                              ? hanh
                              : bao,
                };
            }
            return { zoom: 1.12 };
        },
        get pose() {
            if (!umbrella) return {};
            arms.shows.x = you.x + Math.sin(way) * 3;
            arms.shows.z = you.z + 6;
            return arms;
        },
        get sky() {
            return hook === 'night' ? night : undefined;
        },
        get tune() {
            return 'morning';
        },
        talks: (on: boolean) => desk.talks(on),
        nudge() {
            const { stage } = game;
            if (stage === 'ask') return nudges.kien;
            if (stage === 'yards') return nudges.yard;
            return stage === 'help' ? nudges.friends : nudges.tower;
        },
        things: () => [{ x: TOWER.x, y: 1, z: TOWER.z, size: 0.4 }],
        save: () => store.save(game),
        probe: () => ({
            game,
            y: you.y,
            speed: you.speed,
            back,
            umbrella,
            hops,
            ring,
            bridge,
            eyes,
            read,
            asking: desk.asking?.id,
            heard: desk.heard?.id,
            reason: desk.reason?.text.en,
            plays: desk.plays,
            telling,
            hanh: [hanh.x, hanh.z],
            kien: [kien.x, kien.z],
        }),
    };
    return run;
}
