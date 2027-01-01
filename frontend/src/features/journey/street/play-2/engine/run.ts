/** Everything that moves in the mission, frame by frame. Knows nothing of drawing, sound or React. */
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Line } from '../../../data/types';
import type { StreetEvent, Target } from '../../chapter';
import { createForks } from '../../engine/forks';
import {
    lookAt,
    person,
    runAway,
    stand,
    turnTo,
    walkTo,
} from '../../engine/person';
import { createWalker } from '../../engine/walker';
import { count, limitOf, sentence, type Limit } from '../../logic/sentence';
import { away, type Spot } from '../../logic/spot';
import {
    forks,
    goals,
    nudges,
    questionOf,
    said,
    type Branch,
    type ItemId,
} from '../data/mission';
import {
    BAG_BOX,
    BOX,
    branches,
    calls,
    CATCH,
    CORNER,
    crates,
    GUARDED,
    items,
    LATER,
    map,
    meets,
    posts,
    rests,
    RESUME,
    shut,
    SLIP,
    stands,
    TYRES,
} from '../data/map';
import {
    BACK_DOOR,
    gates,
    inShop,
    prints,
    YARD,
    type GateId,
} from '../../data/street';
import * as rules from '../logic/mission';
import * as shop from '../logic/shop';
import { obstacles } from '../data/night';
import { createNight, type NightEvent, type NightNear } from './night';

/** Metres a second. */
const NAM = { work: 1.9, sprint: 8 };
/** Seconds you see Nam send you out, and the most it may take until he says so. */
const OUT = { after: 2.4, most: 14 };
/** Seconds everything is slow when he finds you. */
const SLOW = 0.8;
/** Seconds the door holds when Nam slams it. */
const DOOR = 1.5;
/** The last picture: Nam under the roof of the stall, then the theatre behind him. */
const LAST = {
    nam: { from: { x: 25.6, y: 2.1, z: 1.1 }, at: { x: 38, y: 2.3, z: -0.7 } },
    theatre: {
        from: { x: 27.6, y: 1.7, z: 0.7 },
        at: { x: 60, y: 5.4, z: -0.4 },
    },
};

export type Face = 'calm' | 'cross' | 'nervous';
type Near = Target &
    (
        | { kind: 'slip' }
        | { kind: 'gate'; id: GateId }
        | { kind: 'item'; id: ItemId }
        /** The bell once more: it calls Nam. */
        | { kind: 'lure'; id: 'bell' }
        | NightNear
    );

export type Event =
    | StreetEvent
    | NightEvent
    | { type: 'open'; item: ItemId }
    /** Nam has become more or less suspicious. */
    | { type: 'doubt'; level: number; caught?: boolean }
    /** Out of the shop: you stand in the yard. */
    | { type: 'out' }
    /** Nam is where he said he would go. */
    | { type: 'arrived'; post: shop.Post }
    | { type: 'slip' }
    | { type: 'refuse'; id: GateId }
    | { type: 'chase' }
    | { type: 'caught' };

export type NamRun = ReturnType<typeof createRun>;

export function createRun(
    start: rules.Mission,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    let mission = start;
    const spots = RESUME[mission.segment];
    const at =
        mission.segment === 'done'
            ? LATER[mission.night.step]
            : spots[Math.min(mission.fork, spots.length - 1)];
    let toldTyres = mission.slip || mission.segment !== 'trail';
    let door = 0;
    /** He runs: from his last answer on, which is a little after the question. */
    let fleeing = false;
    let waited = 0;
    /** Your last question was right, and he has not answered yet. */
    let hit = false;
    let greeted = mission.solved.length > 0;
    let watch: shop.Watch = { phase: 'work', left: 4, post: 'counter' };
    let hunt = shop.untouched();
    /** What you search right now, with your paws in it. */
    let searching: ItemId | undefined;
    /** He has told you off: let go of E first. */
    let spent = false;
    let level = 0;
    /** Seconds until you stand outside. */
    let out: number | undefined;
    let limit: Limit | undefined;
    let timed = true;
    let slow = 0;
    let noise = 0;
    /** Somebody says something. The game tells. */
    let talks = false;
    let toldHigh = -Infinity;
    /** Along the wall. */
    let box: number = BOX.from;
    /** What you ask about, and for how long the camera stays close if you stay too. */
    let asking: ItemId | undefined;
    let close = 0;
    /** When he rode off, and whether all look at the theatre: the end of him. */
    let ride: number | undefined =
        mission.segment === 'done' ? -100 : undefined;
    let theatre = false;
    let over = false;

    const nam = {
        ...person(posts.counter),
        mood: 'calm' as Face,
        /** Looks at you while he talks, or when you come near. */
        listens: 0,
        jolt: 0,
        rest: 0,
        point: 0,
        waits: false,
        there: true,
    };
    const lookAtYou = (dt: number) => lookAt(nam, you, dt, asking ? 0.7 : 1.15);

    /** After a reload in the chase he waits where he would be. */
    function placeNam() {
        const { segment, fork } = mission;
        if (segment === 'shop' || segment === 'trail') {
            nam.mood = moodNow();
            if (rules.guards(mission)) {
                Object.assign(nam, CORNER);
                watch = { ...watch, phase: 'guard', left: 0 };
            } else if (segment === 'shop') toWork();
            return;
        }
        nam.mood = 'nervous';
        nam.rest =
            segment === 'done' ? rests.length - 1 : Math.max(0, fork - 1);
        const end = rests[nam.rest].way.at(-1)!;
        Object.assign(nam, { x: end.x, z: end.z, waits: true });
        nam.point = rests[nam.rest].way.length;
        door = DOOR + 1;
        fleeing = true;
    }
    /** Cross when he has seen something; else in a hurry, more and more. */
    const moodNow = (): Face =>
        level ? 'cross' : mission.solved.length >= 4 ? 'nervous' : 'calm';

    function change(next: rules.Mission) {
        if (next === mission) return;
        mission = next;
        emit({ type: 'mission' });
    }

    /** What is shut right now. */
    function solids(): Box[] {
        const { segment } = mission;
        const boxes: Box[] = [];
        if (segment === 'trail') boxes.push(shut.shop);
        if (!fleeing || door < DOOR) boxes.push(shut.backDoor);
        if (!fleeing) boxes.push(shut.plaza);
        if (segment === 'shop') {
            if (asking || out !== undefined) boxes.push(shut.inside);
            if (!rules.guards(mission)) boxes.push(BAG_BOX);
        }
        if (searching !== 'clock')
            boxes.push([
                box - BOX.half,
                box + BOX.half,
                BOX.z - BOX.half,
                BOX.z + BOX.half,
                BOX.h,
            ]);
        // It has fallen over behind him.
        if (fleeing && you.air < 0.26) boxes.push(crates[0]);
        if (night.on) boxes.push(...obstacles);
        return boxes;
    }

    function* targets(): Generator<Near> {
        const { segment, slip } = mission;
        yield* night.targets();
        if (segment === 'trail') {
            if (!slip) yield { kind: 'slip', ...SLIP, y: 0.2, word: 'take' };
            for (const id of ['flowers', 'shop', 'green'] as const)
                yield {
                    kind: 'gate',
                    id,
                    x: gates[id].x,
                    z: gates[id].z,
                    y: 1.4,
                    word: 'knock',
                };
        }
        if (segment === 'shop' && inShop(you) && !asking && !out) {
            for (const [id, spot] of Object.entries(items))
                if (rules.canAsk(mission, id as ItemId))
                    yield item(id as ItemId, spot);
            if (rules.canAsk(mission, 'ribbon'))
                yield item('ribbon', { ...GUARDED, y: 0.5 });
            if (mission.solved.includes('bell') && watch.phase !== 'lured')
                yield {
                    kind: 'lure',
                    id: 'bell',
                    ...items.bell,
                    word: 'ring',
                    tells: true,
                };
        }
    }
    /** The bell rings at once. All else is searched by holding the key. */
    function item(id: ItemId, spot: Spot & { y: number }): Near {
        const near = { kind: 'item', id, ...spot, over: 0.3 } as const;
        if (id === 'bell') return { ...near, word: 'ring' };
        return {
            ...near,
            word: 'hold',
            tells: mission.solved.every((each) => each === 'bell'),
            hold: {
                part: () => hunt.done[id] ?? 0,
                strain,
                bad: watched,
            },
        };
    }

    function act(near: Near) {
        if (near.kind === 'slip') {
            change(rules.readSlip(mission));
            emit({ type: 'slip' });
        } else if (near.kind === 'gate') {
            const { id, x, z, y } = near;
            const { mission: next, opens } = rules.knock(mission, id);
            emit({ type: 'effect', name: 'knock', at: near });
            change(next);
            if (opens) emit({ type: 'effect', name: 'gate', at: near });
            else if (id !== 'shop') {
                emit({ type: 'refuse', id });
                emit({
                    type: 'say',
                    lines: [said.notHere[id]],
                    from: { x, z: z - 0.55, y: y + 1.5 },
                });
            }
        } else if (near.kind === 'item') {
            // Everything else is searched by holding the key.
            if (near.id === 'bell') {
                emit({ type: 'effect', name: 'ding', at: near });
                found('bell');
            } else if (near.id === 'clock' && !reachesClock()) {
                if (walk.clock - toldHigh < 5) return;
                toldHigh = walk.clock;
                emit({ type: 'say', lines: [said.high] });
            }
        } else if (near.kind === 'lure') {
            emit({ type: 'effect', name: 'ding', at: near });
            emit({ type: 'say', lines: [said.coming] });
            watch = { phase: 'lured', left: shop.TIMES.lured, post: 'counter' };
            nam.listens = 0;
        } else night.act(near);
    }

    const reachesClock = () => box < BOX.to + 0.06;
    /** Against the box from one side, and it slides along the wall. */
    function push(input: Input, dt: number) {
        const far = you.x - box;
        const way = Math.sign(input.x);
        if (!way || way === Math.sign(far) || you.air > 0.1) return;
        if (Math.abs(you.z - BOX.z) > BOX.half + 0.18) return;
        if (Math.abs(far) > BOX.half + 0.25) return;
        const to = Math.max(BOX.to, Math.min(BOX.from, box + way * 1.15 * dt));
        if (to === box) return;
        box = to;
        noise -= dt;
        if (noise > 0) return;
        noise = 0.28;
        emit({ type: 'effect', name: 'scrape', at: { x: box, z: BOX.z } });
    }

    const watched = () => seesYou() || watch.phase === 'notice';
    const strain = () =>
        searching === 'tape' ? Math.min(1, hunt.pull / shop.TIMES.tape) : 0;
    const seesYou = () => nam.listens > 0 || shop.sees(watch.phase, nam, you);
    /** He believes you a little less, or more. At the end of it you have to go. */
    function believe(by: 1 | -1, caught = false) {
        level = shop.doubt(level, by);
        nam.mood = moodNow();
        const enough = level === shop.MOST_DOUBT;
        if (enough) {
            // What you had in your paws goes back.
            if (asking) hunt = { ...hunt, done: { ...hunt.done, [asking]: 0 } };
            asking = undefined;
            limit = undefined;
            searching = undefined;
            out = OUT.most;
        }
        emit({ type: 'doubt', level, caught });
        return enough;
    }
    /** Your paws have it, he turns round, and only a question helps. */
    function found(id: ItemId) {
        searching = undefined;
        asking = id;
        slow = SLOW;
        nam.jolt = 0.6;
        const first = !mission.solved.length;
        limit = limitOf(questionOf(id), first, timed);
        emit({ type: 'effect', name: 'found', at: you });
        emit({ type: 'open', item: id });
        emit({
            type: 'say',
            lines: id === 'ribbon' ? [said.ribbon, said.hey] : [said.hey],
        });
    }
    /** Holding E at something. */
    function rummage(holds: boolean, pressed: boolean, dt: number) {
        if (!holds || pressed) spent = false;
        const id = walk.near?.kind === 'item' ? walk.near.id : undefined;
        const can =
            holds &&
            !spent &&
            id &&
            id !== 'bell' &&
            (id !== 'clock' || reachesClock());
        if (!can) {
            searching = undefined;
            hunt = shop.letGo(hunt);
            return;
        }
        if (searching !== id) noise = 0;
        searching = id;
        noise -= dt;
        if (noise <= 0) {
            noise = 0.34;
            emit({
                type: 'effect',
                name:
                    id === 'tape' ? 'rip' : id === 'ribbon' ? 'zip' : 'search',
                at: you,
            });
        }
        const { search, result } = shop.search(hunt, id, seesYou(), dt);
        hunt = search;
        if (result === 'found') found(id);
        if (result === 'loud') turnRound();
        if (result === 'caught') {
            spent = true;
            searching = undefined;
            nam.jolt = 0.6;
            watch = { ...watch, phase: 'look', left: shop.TIMES.look };
            const enough = believe(1, true);
            if (enough) emit({ type: 'say', lines: [said.out] });
        }
    }
    function turnRound() {
        const next = shop.hear(watch);
        if (next === watch) return;
        watch = next;
        emit({ type: 'effect', name: 'notice', at: nam });
    }

    /** Something you still need is behind his back there: the thing you wait at, if any. */
    const frees = (post: shop.Post) => {
        const at = walk.near?.kind === 'item' ? walk.near.id : undefined;
        return Object.entries(stands).some(
            ([id, spot]) =>
                rules.canAsk(mission, id as ItemId) &&
                (at ?? id) === id &&
                (id === 'bell' || !shop.sees('work', posts[post], spot)),
        );
    };
    const waits = () =>
        walk.near?.kind === 'item' && walk.near.id !== 'bell' && seesYou();
    const world = (there: boolean) => ({
        there,
        talks,
        guards: rules.guards(mission),
        waits: waits(),
        frees,
        random,
    });

    /** Off to work, away from something you need. */
    function toWork() {
        const post = shop.pickPost(watch.post, world(true));
        watch = { phase: 'walk', left: 0, post };
    }

    function work(dt: number) {
        nam.listens = Math.max(0, nam.listens - dt);
        if (out !== undefined) return lookAtYou(dt);
        if (asking) {
            // He comes over, so you talk to his face.
            if (walkTo(nam, meets[asking], 2.9, dt)) lookAtYou(dt);
            return;
        }
        if (nam.listens > 0) return lookAtYou(dt);
        // Nobody to watch: he and his noises wait until you are in.
        if (mission.segment !== 'shop' || !inShop(you)) {
            stand(nam, dt);
            return;
        }
        const { phase, post } = watch;
        const goes = phase === 'walk' || phase === 'lured';
        const to =
            goes && rules.guards(mission) && phase === 'walk'
                ? CORNER
                : posts[post];
        const there = goes
            ? walkTo(nam, to, phase === 'lured' ? 2.6 : NAM.work, dt)
            : true;
        if (there) {
            stand(nam, dt);
            if (phase === 'look' || phase === 'guard') lookAtYou(dt);
            else if (phase !== 'notice') turnTo(nam, to.face, 8, dt);
        }
        const shines =
            searching === 'phone' && away(nam, you) < shop.SHINE.near;
        const hurry = waits() ? shop.WAITING : shines ? shop.SHINE.quicker : 1;
        const next = shop.tick(
            watch,
            dt * (phase === 'work' ? hurry : 1),
            world(there),
        );
        if (next.phase !== phase) {
            if (next.phase === 'notice')
                emit({ type: 'effect', name: 'notice', at: nam });
            if (phase === 'walk' && next.phase === 'work')
                emit({ type: 'arrived', post });
            if (
                next.phase === 'walk' &&
                next.post !== post &&
                !rules.guards(mission) &&
                !talks
            )
                emit({ type: 'say', lines: [said.goes[next.post]] });
        }
        watch = next;
    }
    /** The last second before you stand in the yard, and the limit of your question. */
    function wait(dt: number) {
        slow = Math.max(0, slow - dt);
        if (out !== undefined) {
            out -= dt;
            if (out > 0) return;
            out = undefined;
            level = 0;
            nam.mood = moodNow();
            nam.listens = 0;
            walk.put(YARD, 0);
            emit({ type: 'doubt', level });
            emit({ type: 'out' });
        } else if (asking && !talks) {
            const { limit: next, over } = count(limit, dt);
            limit = next;
            if (over)
                emit({
                    type: 'say',
                    lines: [believe(1) ? said.out : said.hey],
                });
        }
    }

    function flee(dt: number) {
        const before = nam.x;
        const left = runAway(nam, you, dt, {
            rests,
            speed: NAM.sprint,
            crates,
            // He does not leave before you have found the way to him.
            found: mission.fork > nam.rest || nam.rest >= forks.length,
        });
        if (left) {
            nam.there = true;
            emit({ type: 'effect', name: 'whoosh', at: nam });
            if (nam.rest === 2) emit({ type: 'say', lines: [said.away] });
        }
        if (before < BACK_DOOR[1] && nam.x >= BACK_DOOR[1])
            emit({ type: 'effect', name: 'slam', at: nam });
    }
    function flight() {
        fleeing = true;
        Object.assign(nam, {
            rest: 0,
            point: 0,
            waits: false,
            mood: 'nervous',
        });
        door = 0;
        turnings.start(1);
        emit({ type: 'chase' });
        walk.teach('Shift');
    }
    function chase(dt: number) {
        flee(dt);
        const was = door;
        door += dt;
        if (was < DOOR && door >= DOOR)
            emit({
                type: 'effect',
                name: 'burst',
                at: { x: BACK_DOOR[0], z: -8.1 },
            });
        if (away(you, { x: 25.4, z: -8.1 }) < 1.6) walk.teach('Space');
        turnings.step(you, dt);
        if (nam.waits && away(you, CATCH) < CATCH.reach) {
            const next = rules.caught(mission);
            if (next !== mission) {
                over = true;
                change(next);
                emit({ type: 'caught' });
            }
        }
    }

    function trail() {
        const print = prints.some((p) => p.x > 2 && away(you, p) < 1.2);
        if (print) walk.teach('F');
        if (!toldTyres && away(you, TYRES) < 1.8) {
            toldTyres = true;
            emit({ type: 'say', lines: [said.tyres] });
        }
    }

    const walk = createWalker<Near>(map, emit, { at, solids, targets, act });
    const { you } = walk;
    const night = createNight({
        start: mission.night,
        change: (next) => change({ ...mission, night: next }),
        walk,
        emit,
        random,
    });
    const turnings = createForks<Branch>({
        forks,
        calls,
        ways: branches,
        at: () => mission.fork,
        turn: (way) => change(rules.turn(mission, way)),
        say: (line, from) => emit({ type: 'say', lines: [line], from }),
    });
    placeNam();
    if (mission.segment === 'done') night.begin();
    /** The camera comes near: you are asking Nam. */
    const isClose = () => close > 0 && !fleeing && inShop(you);

    return {
        walk,
        you,
        nam,
        night,
        get mission() {
            return mission;
        },
        /** 0 while the back door holds, then 1. */
        get doorOpen() {
            return door >= DOOR;
        },
        get fleeing() {
            return fleeing;
        },
        get watch() {
            return watch;
        },
        /** How suspicious Nam is, from 0 to 3. */
        get doubt() {
            return level;
        },
        get asking() {
            return asking;
        },
        /** Time for the question, when there is a limit. */
        get limit() {
            return limit;
        },
        get searching() {
            return searching;
        },
        get slow() {
            return slow > 0;
        },
        /** Where the box is that you stand on. */
        get box() {
            return box;
        },
        /** How much of a thing is searched, from 0 to 1. */
        part: (id: ItemId) => hunt.done[id] ?? 0,
        /** How near the tape is to being heard, from 0 to 1. */
        get strain() {
            return strain();
        },
        /** Whether he would catch you if you touched something here. */
        watched,
        timed(value: boolean) {
            timed = value;
            if (!value) limit = undefined;
            night.timed(value);
        },
        talks(value: boolean) {
            talks = value;
            night.talks(value);
        },
        /** He has said it all and goes back to work. */
        resume() {
            nam.listens = 0;
        },
        /** He says that you must go. */
        sendOut() {
            if (out !== undefined) out = Math.min(out, OUT.after);
        },
        step(keys: Input & { hold?: boolean }, dt: number) {
            const time = Math.min(dt, 0.05);
            // Busy paws, or on the way out: Bu stays where it is.
            const input =
                searching || out !== undefined
                    ? { ...keys, x: 0, z: 0, jump: false, use: false }
                    : night.input(keys);
            push(input, time);
            if (!rules.isOver(mission))
                mission = { ...mission, time: mission.time + time };
            if (asking) close = 6;
            else close = you.speed > 0.6 ? 0 : Math.max(0, close - time);
            walk.step(input, dt, night.pace);
            night.step(keys, time);
            const upon = searching === 'clock';
            if (mission.segment === 'shop' && !asking && out === undefined)
                rummage(!!keys.hold, keys.use, time);
            else if (!keys.hold) spent = false;
            else spent = true;
            if (searching === 'clock')
                Object.assign(you, {
                    x: box,
                    z: BOX.z,
                    y: BOX.h,
                    face: Math.PI,
                });
            // Down again, in front of it
            else if (upon) you.z = BOX.z + BOX.half + 0.21;
            wait(time);

            nam.jolt = Math.max(0, nam.jolt - time);
            if (mission.segment === 'trail') trail();
            if (mission.segment === 'shop' || mission.segment === 'trail')
                work(time);
            if (mission.segment === 'shop' && !greeted && inShop(you)) {
                greeted = true;
                toWork();
                nam.listens = 20;
                emit({
                    type: 'say',
                    lines: [said.gone, said.hello, said.rule, said.wait],
                });
            }
            if (fleeing) {
                if (mission.segment === 'chase') chase(time);
            } else if (mission.segment === 'chase') {
                lookAtYou(time);
                waited += time;
                // Whatever happened to his answer, he must go.
                if (waited > 8) flight();
            }
            // From inside you only see the shop.
            nam.there = !(fleeing && inShop(you) && !inShop(nam));
            walk.look();
        },
        /** Bu asks. Returns whether the question was right. */
        ask(id: ItemId, pieces: readonly string[]) {
            const result = rules.ask(mission, id, pieces);
            const question = questionOf(id);
            const bu: Line = {
                who: 'bu',
                en: sentence(question, pieces),
                vi: result.right ? question.meaning : '',
            };
            const next = result.mission;
            hit = result.right;
            change(next);
            nam.listens = 12;
            const lines = [bu, result.reply];
            if (result.right) {
                asking = undefined;
                limit = undefined;
                believe(-1);
                if (rules.guards(next)) {
                    watch = { ...watch, phase: 'walk', left: 0 };
                    if (next.segment === 'shop') lines.push(said.guard);
                } else {
                    toWork();
                    lines.push(said.goes[watch.post]);
                }
            } else if (believe(1)) lines.push(said.out);
            emit({ type: 'say', lines });
            walk.look();
            return result;
        },
        /** Nam starts to answer. True when your question hit him. */
        answered() {
            nam.mood = moodNow();
            const shaken = hit;
            if (shaken) nam.jolt = 0.6;
            hit = false;
            if (mission.segment === 'chase' && !fleeing) flight();
            return shaken;
        },

        // What the street reads
        get goal() {
            const goal = rules.goalOf(mission, !!asking);
            return goal ? goals(mission.solved.length)[goal] : night.goal;
        },
        get busy() {
            return !!asking || night.busy;
        },
        get done() {
            return rules.isOver(mission);
        },
        get isNew() {
            return mission.segment === 'trail' && !mission.slip;
        },
        get shot() {
            if (over) return { still: theatre ? LAST.theatre : LAST.nam };
            if (night.on) return night.shot;
            const chases = mission.segment === 'chase';
            return {
                zoom: inShop(you) ? 0.8 : chases ? 1.12 : 1,
                talk: isClose() ? nam : undefined,
            };
        },
        get pose() {
            return { shows: asking && nam, digs: !!searching };
        },
        get sky() {
            return night.sky;
        },
        get tune() {
            return fleeing && mission.segment === 'chase' ? 'chase' : undefined;
        },
        nudge() {
            const { segment, slip } = mission;
            if (night.on) return night.nudge();
            if (segment === 'trail')
                return slip
                    ? nudges.gate
                    : walk.torch
                      ? nudges.prints
                      : nudges.dark;
            if (segment === 'shop')
                return rules.guards(mission) ? said.guard : nudges.shop;
            return nudges.chase;
        },
        hidesMeaning: (line: Line) =>
            rules.isPuzzle(mission, line) || night.hidesMeaning(line),
        /** What Bu holds up, and what lies in the shop. */
        things: () => [
            ...(isClose() ? [{ ...you, y: you.y + 1.72, size: 0.3 }] : []),
            ...(inShop(you)
                ? Object.values(items).map((item) => ({ ...item, size: 0.25 }))
                : []),
        ],
        save: () => rules.save(mission),
        /** Seconds on the clock when Nam rode off. */
        get ride() {
            return ride;
        },
        rideOff() {
            ride = walk.clock;
        },
        /** At the very end both the camera and Bu turn to the theatre. */
        showTheatre() {
            theatre = true;
            you.face = Math.PI / 2;
        },
        /** He is gone, and the play goes on. */
        goOn() {
            over = false;
            night.begin(true);
        },
        probe: () => ({
            nam: [nam.x, nam.z],
            asking,
            mission,
            watch,
            doubt: level,
            box,
            limit,
            searching,
            watched: watched(),
            ...night.probe(),
        }),
    };
}
