/** Everything that moves in the mission, frame by frame. Knows nothing of drawing, sound or React. */
import {
    createPlayer,
    ease,
    stepPlayer,
    type Input,
} from '@/features/town/engine/player';
import type { Box, Place } from '@/features/town/engine/walk';
import type { Line } from '../../data/types';
import {
    forks,
    questionOf,
    questions,
    said,
    type Branch,
    type GateId,
    type ItemId,
} from '../data/mission';
import {
    BACK_DOOR,
    BAG,
    branches,
    calls,
    CATCH,
    CORNER,
    crates,
    gates,
    inShop,
    items,
    meets,
    prints,
    puddles,
    rests,
    RESUME,
    rounds,
    sheets,
    shut,
    SLIP,
    street,
    toys,
    TYRES,
    within,
    type Spot,
    type Toy,
} from '../data/map';
import { VIEW } from './camera';
import * as rules from '../logic/mission';

/** Bu is quicker than people in the alley: the camera is further away. */
const QUICK = 1.35;
const REACH = 1.35;
/** Metres a second. */
const NAM = { work: 1.3, sprint: 8 };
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
    | { kind: 'toy'; id: string; toy: Toy }
    | { kind: 'door' };
export type Near = Target & Spot & { y: number };

export type Event =
    | { type: 'say'; lines: Line[]; from?: Spot & { y: number } }
    | { type: 'near'; near?: Near }
    | { type: 'open'; item: ItemId }
    | { type: 'slip' }
    | { type: 'toy'; id: string; toy: Toy; at: Spot }
    | { type: 'step'; wet: boolean; run: boolean }
    | { type: 'splash'; at: Spot }
    | {
          type: 'effect';
          name: 'knock' | 'gate' | 'slam' | 'burst' | 'rustle' | 'whoosh';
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

export function createRun(start: rules.Mission, emit: (event: Event) => void) {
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
    /** What you ask about, and for how long the camera stays close if you stay too. */
    let asking: ItemId | undefined;
    let close = 0;
    let inWrong: Branch | undefined;

    const nam = {
        ...rounds[1],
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
        round: 1,
        wait: 1.5,
        /** Which rest he is on the way to or waits at, and the next point on that way. */
        rest: 0,
        point: 0,
        waits: false,
        there: true,
        riding: false,
    };
    /** After a reload in the chase he waits where he would be. */
    function placeNam() {
        const { segment, solved, fork } = mission;
        if (segment === 'shop' || segment === 'trail') {
            nam.mood = moodAfter(solved.length);
            if (solved.length >= questions.length - 1)
                Object.assign(nam, CORNER);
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
    const moodAfter = (solved: number): Face =>
        solved >= 4 ? 'nervous' : solved >= 2 ? 'cross' : 'calm';
    placeNam();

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
        if (segment === 'shop' && inShop(you)) {
            for (const [id, spot] of Object.entries(items))
                if (rules.canAsk(mission, id as ItemId))
                    yield { kind: 'item', id: id as ItemId, ...spot };
            if (rules.canAsk(mission, 'ribbon'))
                yield { kind: 'item', id: 'ribbon', x: nam.x, z: nam.z, y: 1 };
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
            asking = near.id;
            emit({ type: 'open', item: near.id });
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

    function work(dt: number) {
        nam.listens = Math.max(0, nam.listens - dt);
        const hides = mission.solved.length >= questions.length - 1;
        if (asking && asking !== 'ribbon' && !hides) {
            // He comes over, so you talk to his face.
            if (walkNam(meets[asking], NAM.work * 2.2, dt)) lookAtYou(dt);
            return;
        }
        if (nam.listens > 0) return lookAtYou(dt);
        if (hides) {
            if (walkNam(CORNER, NAM.work * 1.6, dt)) lookAtYou(dt);
            return;
        }
        const to = rounds[nam.round];
        if (nam.wait > 0) {
            nam.wait -= dt;
            nam.pace += -nam.pace * ease(12, dt);
            nam.face += wrap(to.face - nam.face) * ease(8, dt);
        } else if (walkNam(to, NAM.work, dt)) {
            nam.wait = 2.2;
            // He goes on to the next one when that is over.
            nam.round = (nam.round + 1) % rounds.length;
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
        /** You put the thing back. */
        leave() {
            asking = undefined;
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
        step(input: Input, dt: number) {
            const time = Math.min(dt, 0.05);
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

            nam.jolt = Math.max(0, nam.jolt - time);
            if (mission.segment === 'trail') trail();
            if (mission.segment === 'shop' || mission.segment === 'trail')
                work(time);
            if (mission.segment === 'shop' && !greeted && inShop(you)) {
                greeted = true;
                nam.listens = 8;
                emit({ type: 'say', lines: [said.gone, said.hello] });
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
            nam.listens = 5;
            const lines = [bu, result.reply];
            if (next.solved.length === questions.length - 1 && result.right)
                lines.push(said.ribbon);
            emit({ type: 'say', lines });
            look();
            return result;
        },
        /** Nam starts to answer. True when your question hit him. */
        answered() {
            const { length } = mission.solved;
            nam.mood = moodAfter(length);
            const shaken = hit;
            if (shaken) nam.jolt = 0.6;
            hit = false;
            nam.listens = Math.min(nam.listens, 3);
            if (mission.segment === 'chase' && !fleeing) flight();
            return shaken;
        },
        bag: () => (mission.solved.length >= questions.length - 1 ? nam : BAG),
    };
}
