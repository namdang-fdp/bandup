/** Everything that moves in the mission, frame by frame. Knows nothing of drawing, sound or React. */
import {
    createPlayer,
    ease,
    stepPlayer,
    type Input,
} from '@/features/town/engine/player';
import type { Box, Place } from '@/features/town/engine/walk';
import type { Line } from '../../../data/types';
import {
    forks,
    questionOf,
    said,
    type Branch,
    type GateId,
    type ItemId,
} from '../data/mission';
import {
    BACK_DOOR,
    BAG_BOX,
    BOX,
    branches,
    calls,
    CATCH,
    CORNER,
    crates,
    gates,
    GUARDED,
    inShop,
    items,
    meets,
    prints,
    posts,
    puddles,
    rests,
    RESUME,
    sheets,
    shut,
    SLIP,
    stands,
    street,
    toys,
    TYRES,
    within,
    YARD,
    type Spot,
    type Toy,
} from '../data/map';
import { VIEW } from '../../engine/camera';
import * as rules from '../logic/mission';
import * as shop from '../logic/shop';

/** Bu is quicker than people in the alley: the camera is further away. */
const QUICK = 1.35;
const REACH = 1.35;
/** Metres a second. */
const NAM = { work: 1.9, sprint: 8 };
/** Seconds you see Nam send you out, and the most it may take until he says so. */
const OUT = { after: 2.4, most: 14 };
/** Seconds everything is slow when he finds you. */
const SLOW = 0.8;
/** Seconds the door holds when Nam slams it. */
const DOOR = 1.5;
/** Seconds between two calls at a fork. */
const CALL_AGAIN = 6.5;
/** How far and how wide the torch shines, and as a cosine. */
export const TORCH = { far: 5.5, wide: Math.cos(0.5) };

export type Face = 'calm' | 'cross' | 'nervous';
export type Target =
    | { kind: 'slip' }
    | { kind: 'gate'; id: GateId }
    | { kind: 'item'; id: ItemId }
    /** The bell once more: it calls Nam. */
    | { kind: 'lure'; id: 'bell' }
    | { kind: 'toy'; id: string; toy: Toy }
    | { kind: 'door' };
export type Near = Target & Spot & { y: number };

export type Event =
    | { type: 'say'; lines: Line[]; from?: Spot & { y: number } }
    | { type: 'near'; near?: Near }
    | { type: 'open'; item: ItemId }
    /** Nam has become more or less suspicious. */
    | { type: 'doubt'; level: number; caught?: boolean }
    /** Out of the shop: you stand in the yard. */
    | { type: 'out' }
    /** Nam is where he said he would go. */
    | { type: 'arrived'; post: shop.Post }
    | { type: 'slip' }
    | { type: 'toy'; id: string; toy: Toy; at: Spot }
    | { type: 'step'; wet: boolean; run: boolean }
    | { type: 'splash'; at: Spot }
    | {
          type: 'effect';
          name:
              | 'knock'
              | 'gate'
              | 'slam'
              | 'burst'
              | 'rustle'
              | 'whoosh'
              | 'ding'
              | 'notice'
              | 'found'
              | 'scrape'
              | 'search'
              | 'rip'
              | 'zip';
          at: Spot;
      }
    | { type: 'refuse'; id: GateId }
    | { type: 'teach'; key: 'F' | 'Shift' | 'Space' }
    | { type: 'mission'; mission: rules.Mission }
    | { type: 'chase'; on: boolean }
    | { type: 'caught' }
    /** The camera has flown in, and you may walk. */
    | { type: 'landed' };

const away = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (from: Spot, to: Spot) =>
    Math.atan2(to.x - from.x, to.z - from.z);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export type Run = ReturnType<typeof createRun>;

export function createRun(
    start: rules.Mission,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    let mission = start;
    const spots = RESUME[mission.segment];
    const at = spots[Math.min(mission.fork, spots.length - 1)];
    const you = createPlayer({
        ...street,
        spawn: { ...at, face: 0, yaw: 0 },
    });
    /** Seconds since something happened, for the things that wait. */
    let clock = 0;
    let near: Near | undefined;
    let torch = false;
    const taught = new Set<string>();
    let toldTyres = mission.slip || mission.segment !== 'trail';
    let wasIn = { puddle: false, sheet: false };
    /** Seconds a wet sheet still hangs over your ears. */
    let covered = 0;
    let door = 0;
    /** He runs: from his last answer on, which is a little after the question. */
    let fleeing = false;
    let waited = 0;
    /** Your last question was right, and he has not answered yet. */
    let hit = false;
    let greeted = mission.solved.length > 0;
    let callIn = 0;
    let watch: shop.Watch = { phase: 'work', left: 4, post: 'counter' };
    let hunt = shop.untouched();
    /** What you search right now, with your paws in it. */
    let searching: ItemId | undefined;
    /** He has told you off: let go of E first. */
    let spent = false;
    let level = 0;
    /** Seconds until you stand outside. */
    let out: number | undefined;
    let limit: shop.Limit | undefined;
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
    let inWrong: Branch | undefined;

    const nam = {
        ...posts.counter,
        y: 0,
        air: 0,
        rise: 0,
        stride: 0,
        pace: 0,
        run: false,
        mood: 'calm' as Face,
        /** Looks at you while he talks, or when you come near. */
        listens: 0,
        jolt: 0,
        /** Which rest he is on the way to or waits at, and the next point on that way. */
        rest: 0,
        point: 0,
        waits: false,
        there: true,
        riding: false,
    };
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
        emit({ type: 'mission', mission });
    }
    const teach = (key: 'F' | 'Shift' | 'Space') => {
        if (taught.has(key)) return;
        taught.add(key);
        emit({ type: 'teach', key });
    };

    /** What is shut right now, and the crates unless you are above them. */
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
        if (you.air < 0.26)
            boxes.push(...crates.filter((_, i) => i || fleeing));
        return boxes;
    }
    let place: Place = street;
    let shape = '';
    function placeNow() {
        const list = solids();
        const key = list.map((box) => box.join()).join('|');
        if (key !== shape) {
            shape = key;
            place = { ...street, boxes: [...street.boxes, ...list] };
        }
        return place;
    }

    function* targets(): Generator<Near> {
        const { segment, slip } = mission;
        if (segment === 'trail') {
            if (!slip) yield { kind: 'slip', ...SLIP, y: 0.2 };
            for (const id of ['flowers', 'shop', 'green'] as const)
                yield {
                    kind: 'gate',
                    id,
                    x: gates[id].x,
                    z: gates[id].z,
                    y: 1.4,
                };
        }
        if (segment === 'shop' && inShop(you) && !asking && !out) {
            for (const [id, spot] of Object.entries(items))
                if (rules.canAsk(mission, id as ItemId))
                    yield { kind: 'item', id: id as ItemId, ...spot };
            if (rules.canAsk(mission, 'ribbon'))
                yield { kind: 'item', id: 'ribbon', ...GUARDED, y: 0.5 };
            if (mission.solved.includes('bell') && watch.phase !== 'lured')
                yield { kind: 'lure', id: 'bell', ...items.bell };
        }
        for (const { id, kind, x, z, y } of toys)
            yield { kind: 'toy', id, toy: kind, x, z, y };
    }

    function look() {
        let best: Near | undefined;
        let least = REACH;
        for (const target of targets()) {
            const far = away(you, target);
            // What the mission needs comes before what is only for fun.
            const cost = far + (target.kind === 'toy' ? 0.25 : 0);
            if (cost < least) [best, least] = [target, cost];
        }
        const same =
            best?.kind === near?.kind &&
            (best as { id?: string })?.id === (near as { id?: string })?.id;
        if (same) return;
        near = best;
        emit({ type: 'near', near });
    }

    function act() {
        if (!near) return;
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
                if (clock - toldHigh < 5) return;
                toldHigh = clock;
                emit({ type: 'say', lines: [said.high] });
            }
        } else if (near.kind === 'lure') {
            emit({ type: 'effect', name: 'ding', at: near });
            emit({ type: 'say', lines: [said.coming] });
            watch = { phase: 'lured', left: shop.TIMES.lured, post: 'counter' };
            nam.listens = 0;
        } else if (near.kind === 'toy') {
            const { id, toy, x, z, y } = near;
            emit({ type: 'toy', id, toy, at: { x, z } });
            if (toy === 'vendor')
                emit({
                    type: 'say',
                    lines: [said.noodles],
                    from: { x, z, y: y + 0.4 },
                });
        }
        look();
    }

    /** Moves Nam towards a spot. True when he is there. */
    function walkNam(to: Spot, speed: number, dt: number) {
        const far = away(nam, to);
        const reach = Math.min(far, speed * dt);
        const turn = wrap(angle(nam, to) - nam.face);
        if (far > 0.02) {
            nam.face += turn * ease(12, dt);
            nam.x += ((to.x - nam.x) / far) * reach;
            nam.z += ((to.z - nam.z) / far) * reach;
        }
        nam.stride += reach * (speed > 3 ? 3.4 : 6.2);
        nam.pace += (Number(far > 0.05) - nam.pace) * ease(12, dt);
        nam.run = speed > 3;
        return far <= reach + 0.02;
    }
    /** Like an actor: towards you, but never with his back to the camera. */
    function lookAtYou(dt: number) {
        const side = wrap(angle(nam, you) - VIEW.yaw);
        const most = asking ? 0.7 : 1.15;
        const to = VIEW.yaw + Math.max(-most, Math.min(most, side));
        nam.face += wrap(to - nam.face) * ease(9, dt);
        nam.pace += -nam.pace * ease(12, dt);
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
        limit = shop.limitOf(questionOf(id), first, timed);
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
        const id = near?.kind === 'item' ? near.id : undefined;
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
        const at = near?.kind === 'item' ? near.id : undefined;
        return Object.entries(stands).some(
            ([id, spot]) =>
                rules.canAsk(mission, id as ItemId) &&
                (at ?? id) === id &&
                (id === 'bell' || !shop.sees('work', posts[post], spot)),
        );
    };
    const waits = () =>
        near?.kind === 'item' && near.id !== 'bell' && seesYou();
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
            if (walkNam(meets[asking], 2.9, dt)) lookAtYou(dt);
            return;
        }
        if (nam.listens > 0) return lookAtYou(dt);
        // Nobody to watch: he and his noises wait until you are in.
        if (mission.segment !== 'shop' || !inShop(you)) {
            nam.pace += -nam.pace * ease(12, dt);
            return;
        }
        const { phase, post } = watch;
        const goes = phase === 'walk' || phase === 'lured';
        const to =
            goes && rules.guards(mission) && phase === 'walk'
                ? CORNER
                : posts[post];
        const there = goes
            ? walkNam(to, phase === 'lured' ? 2.6 : NAM.work, dt)
            : true;
        if (there) {
            nam.pace += -nam.pace * ease(12, dt);
            if (phase === 'look' || phase === 'guard') lookAtYou(dt);
            else if (phase !== 'notice')
                nam.face += wrap(to.face - nam.face) * ease(8, dt);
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
            Object.assign(you, { ...YARD, speed: 0, face: 0 });
            you.y = street.groundAt(YARD.x, YARD.z);
            emit({ type: 'doubt', level });
            emit({ type: 'out' });
        } else if (asking && !talks) {
            const { limit: next, over } = shop.count(limit, dt);
            limit = next;
            if (over)
                emit({
                    type: 'say',
                    lines: [believe(1) ? said.out : said.hey],
                });
        }
    }

    function flee(dt: number) {
        const { way, near: scare } = rests[nam.rest];
        if (nam.waits) {
            lookAtYou(dt);
            const last = nam.rest === rests.length - 1;
            // He does not leave before you have found the way to him.
            const found = mission.fork > nam.rest || nam.rest >= forks.length;
            if (!last && found && away(nam, you) < scare) {
                nam.waits = false;
                nam.rest++;
                nam.point = 0;
                nam.there = true;
                emit({ type: 'effect', name: 'whoosh', at: nam });
                if (nam.rest === 2) emit({ type: 'say', lines: [said.away] });
            }
            return;
        }
        const to = way[nam.point];
        const before = nam.x;
        if (walkNam(to, NAM.sprint, dt)) nam.point++;
        if (nam.air === 0 && crates.some((box) => jumps(box))) nam.rise = 3.4;
        nam.rise -= 9.8 * dt;
        nam.air = Math.max(0, nam.air + nam.rise * dt);
        if (nam.air === 0) nam.rise = 0;
        if (before < BACK_DOOR[1] && nam.x >= BACK_DOOR[1])
            emit({ type: 'effect', name: 'slam', at: nam });
        if (nam.point >= way.length) nam.waits = true;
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
        callIn = 1;
        emit({ type: 'chase', on: true });
        teach('Shift');
    }
    const jumps = ([x0, x1, z0, z1]: Box) =>
        nam.x > x0 - 1 && nam.x < x1 + 0.5 && nam.z > z0 - 1 && nam.z < z1 + 1;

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
        if (away(you, { x: 25.4, z: -8.1 }) < 1.6) teach('Space');

        const spot = calls[mission.fork];
        callIn -= dt;
        if (spot && within(spot.area, you) && callIn <= 0) {
            callIn = CALL_AGAIN;
            emit({
                type: 'say',
                lines: [forks[mission.fork].call],
                from: spot.from,
            });
        }
        const branch = (Object.keys(branches) as Branch[]).find((name) =>
            within(branches[name], you),
        );
        if (branch !== inWrong) {
            inWrong = branch;
            if (branch) {
                const { fork } = mission;
                change(rules.turn(mission, branch));
                if (mission.fork !== fork) callIn = 0;
                else if (forks[fork]?.wrong.includes(branch))
                    callIn = Math.min(callIn, 1);
            }
        }
        if (nam.waits && away(you, CATCH) < CATCH.reach) {
            const next = rules.caught(mission);
            if (next !== mission) {
                change(next);
                emit({ type: 'caught' });
            }
        }
    }

    function trail() {
        const print = prints.some((p) => p.x > 2 && away(you, p) < 1.2);
        if (print) teach('F');
        if (!toldTyres && away(you, TYRES) < 1.8) {
            toldTyres = true;
            emit({ type: 'say', lines: [said.tyres] });
        }
    }

    placeNam();

    return {
        you,
        nam,
        get mission() {
            return mission;
        },
        get place() {
            return place;
        },
        get torch() {
            return torch;
        },
        get covered() {
            return covered;
        },
        /** 0 while the back door holds, then 1. */
        get doorOpen() {
            return door >= DOOR;
        },
        get clock() {
            return clock;
        },
        get fleeing() {
            return fleeing;
        },
        get near() {
            return near;
        },
        /** The camera comes near: you are asking Nam. */
        get close() {
            return close > 0 && !fleeing && inShop(you);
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
            return searching === 'tape'
                ? Math.min(1, hunt.pull / shop.TIMES.tape)
                : 0;
        },
        /** Whether he would catch you if you touched something here. */
        watched: () => seesYou() || watch.phase === 'notice',
        timed(value: boolean) {
            timed = value;
            if (!value) limit = undefined;
        },
        talks(value: boolean) {
            talks = value;
        },
        /** He has said it all and goes back to work. */
        resume() {
            nam.listens = 0;
        },
        /** He says that you must go. */
        sendOut() {
            if (out !== undefined) out = Math.min(out, OUT.after);
        },
        toggleTorch() {
            torch = !torch;
            return torch;
        },
        /** How much of a spot the torch shows, from 0 to 1. */
        lit(spot: Spot) {
            if (!torch) return 0;
            const far = away(you, spot);
            if (far > TORCH.far) return 0;
            const cos = Math.cos(wrap(angle(you, spot) - you.face));
            return far < 0.7 || cos > TORCH.wide ? 1 : 0;
        },
        step(keys: Input & { hold?: boolean }, dt: number) {
            const time = Math.min(dt, 0.05);
            // Busy paws, or on the way out: Bu stays where it is.
            const input =
                searching || out !== undefined
                    ? { ...keys, x: 0, z: 0, jump: false, use: false }
                    : keys;
            push(input, time);
            clock += time;
            if (mission.segment !== 'done')
                mission = { ...mission, time: mission.time + time };
            const water = puddles.some(
                ([x, z, r]) => you.air === 0 && away(you, { x, z }) < r,
            );
            const sheet = sheets.some((area) => within(area, you));
            if (water && !wasIn.puddle)
                emit({ type: 'splash', at: { x: you.x, z: you.z } });
            if (sheet && !wasIn.sheet) {
                covered = 0.9;
                emit({ type: 'effect', name: 'rustle', at: you });
            }
            wasIn = { puddle: water, sheet };
            covered = Math.max(0, covered - time);
            if (asking) close = 6;
            else close = you.speed > 0.6 ? 0 : Math.max(0, close - time);
            const quick = QUICK * (water ? 0.55 : 1) * (covered > 0 ? 0.4 : 1);
            const { stepped, landed } = stepPlayer(
                you,
                { ...input, use: false },
                0,
                dt,
                placeNow(),
                quick,
            );
            if (stepped || landed)
                emit({ type: 'step', wet: water, run: input.run || landed });
            if (input.use) act();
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
            look();
        },
        /** Bu asks. Returns whether the question was right. */
        ask(id: ItemId, pieces: readonly string[]) {
            const result = rules.ask(mission, id, pieces);
            const question = questionOf(id);
            const bu: Line = {
                who: 'bu',
                en: rules.sentence(question, pieces),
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
            look();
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
    };
}
