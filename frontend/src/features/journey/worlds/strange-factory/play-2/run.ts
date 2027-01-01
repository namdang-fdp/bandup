/** Chapter 2, frame by frame: two halves of a plan, six machines to push, and a guard with a lamp. */
import type { Input } from '@/features/town/engine/player';
import type { Line } from '../../../data/types';
import type { Run, Target } from '../../../street/chapter';
import { lookAt, walkTo } from '../../../street/engine/person';
import { createWalker } from '../../../street/engine/walker';
import { away } from '../../../street/logic/spot';
import { t } from '../kit/ask';
import { createDesk, SECONDS, type DeskEvent } from '../kit/desk';
import type { Jet } from '../kit/puffs';
import type { Sample, StationId } from '../kit/stations';
import { DIM, INSIDE } from '../place/parts';
import {
    briefs,
    excuse,
    faults,
    inOrder,
    late,
    mutters,
    nudges,
    papers,
    plan,
    printed,
    quest,
    said,
} from './data';
import { createGuard } from './guard';
import {
    BEGIN,
    BELT,
    HALVES,
    LEVER,
    LINE_Z,
    map,
    OUTSIDE,
    PITCH,
    POSTS,
    PRINTER,
    PUSH_Z,
    slotOf,
} from './map';
import * as rules from './state';

export type Event = DeskEvent | { type: 'seen' };
export type LineRun = ReturnType<typeof createRun>;
type Near = Target &
    (
        | { kind: 'half'; id: rules.HalfId }
        | { kind: 'station'; id: StationId }
        | { kind: 'lever' | 'paper'; id?: undefined }
    );
type Keys = Input & { hold?: boolean };

const PUSH = 2.1;
/** Seconds without trouble after he has seen you. */
const MERCY = 3;
export const CAUGHT = 3;
/** Metres a second, and seconds you look at what went wrong. */
const ROLL = 4;
const LOOK = 1.5;
/** The middle of the line. */
const MID = (slotOf(0) + slotOf(5)) / 2;
const SKIES = { dim: { mood: DIM }, bright: { mood: INSIDE } };
const HIDDEN = new Set(Object.values(mutters).map(({ en }) => en));

export function createRun(
    start: rules.State,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    let game: rules.State = { ...start, missed: { ...start.missed } };
    const desk = createDesk(emit, game.missed);
    /** Where each machine is: they slide to their place. */
    const spots = Object.fromEntries(
        game.order.map((id, i) => [id, slotOf(i)]),
    ) as Record<StationId, number>;
    let held: { id: StationId; before: StationId[] } | undefined;
    let rumble = 0;
    let doubt = 0;
    let mercy = 0;
    /** He has asked, and waits for your answer. */
    let talk = false;
    let trial: { x: number; wait?: number } | undefined;
    /** A paper with a mistake: what the machine makes of it. */
    let mishap: { id: string; time: number } | undefined;
    /** At the end: the lights go on, and the printer starts. */
    let bright = game.step === 'done';
    let told: Line | undefined;
    let finale: 'rolls' | 'glad' | 'prints' | undefined;

    function change(to: Partial<rules.State>) {
        game = { ...game, ...to };
        emit({ type: 'mission' });
        emit({ type: 'desk' });
    }
    const effect = (name: string, at: { x: number; z: number } = walk.you) =>
        emit({ type: 'effect', name, at });

    const guard = createGuard(
        {
            mutters: (to) => {
                told = undefined;
                desk.say([mutters[to]]);
            },
            // What he said, once you can see whether you were right
            arrives: (at) => {
                told = mutters[at];
                emit({ type: 'desk' });
            },
            warns: () => effect('lights', guard.bolt),
        },
        random,
    );
    if (game.step === 'papers' || game.step === 'lever') guard.off('lights');
    else if (game.step === 'push' || game.halves.length) guard.start();

    const walk = createWalker<Near>(map, emit, {
        at: game.step === 'plan' ? BEGIN : { x: 29.4, z: -1 },
        *targets() {
            if (desk.busy || trial || finale) return;
            const { step } = game;
            if (step === 'plan')
                for (const id of ['east', 'west'] as const)
                    if (!game.halves.includes(id))
                        yield {
                            kind: 'half',
                            id,
                            ...HALVES[id],
                            y: 1.3,
                            word: 'take',
                            tells: true,
                        };
            if (step === 'push') {
                for (const id of game.order)
                    yield {
                        kind: 'station',
                        id,
                        x: spots[id],
                        z: PUSH_Z - 0.2,
                        y: 1.5,
                        tells: true,
                        word: t('Hold and walk', 'Giữ và đi để đẩy'),
                        hold: { part: () => (held ? 1 : 0) },
                    };
            }
            if (step === 'push' || step === 'lever')
                yield {
                    kind: 'lever',
                    ...LEVER,
                    y: 1.6,
                    tells: true,
                    word: t('Pull the lever', 'Gạt cần thử'),
                };
            if (step === 'papers')
                yield {
                    kind: 'paper',
                    x: spots[papers[game.papers].at],
                    z: PUSH_Z - 0.2,
                    y: 2.9,
                    tells: true,
                    word: t('Read the paper', 'Đọc tờ giấy'),
                };
        },
        act(near) {
            if (desk.busy || trial) return;
            if (near.kind === 'half') take(near.id);
            else if (near.kind === 'lever') {
                effect('lever');
                trial = { x: BELT.x0 + 0.4 };
                emit({ type: 'desk' });
            } else if (near.kind === 'paper') mend();
        },
    });
    const { you } = walk;
    you.face = BEGIN.face;

    /* The plan */

    function take(id: rules.HalfId) {
        effect('rustle');
        const halves = [...game.halves, id];
        change({ halves });
        guard.start();
        if (halves.length < 2) return;
        desk.judge(
            true,
            'Hai nửa khớp nhau. Mỗi câu nói một việc, và có từ chỉ thứ tự: first, before, after, when, finally.',
            {
                head: t('The plan is whole again', 'Sơ đồ đã đủ hai nửa'),
                text: { en: plan.en, vi: '' },
                waits: true,
                then: () => {
                    change({ step: 'push' });
                    desk.show(briefs.push);
                },
            },
        );
    }

    /* Pushing */

    function push(keys: Keys, dt: number) {
        const near = walk.near;
        if (!held && keys.hold && near?.kind === 'station') {
            held = { id: near.id as StationId, before: [...game.order] };
            emit({ type: 'desk' });
        }
        if (!held) return false;
        if (!keys.hold) {
            drop();
            return false;
        }
        const { id } = held;
        const side = keys.x || Math.sign(spots[id] - you.x) || 1;
        const from = spots[id];
        const last = slotOf(game.order.length - 1);
        spots[id] = Math.max(
            slotOf(0) - 0.6,
            Math.min(last + 0.6, from + keys.x * PUSH * dt),
        );
        const went = Math.abs(spots[id] - from);
        rumble += went;
        if (rumble > 0.55) {
            rumble = 0;
            effect('roll', you);
        }
        const to = Math.round((spots[id] - slotOf(0)) / PITCH);
        if (to !== game.order.indexOf(id)) {
            game = { ...game, order: rules.moved(game.order, id, to) };
            effect('clank', { x: spots[id], z: LINE_Z });
            emit({ type: 'desk' });
        }
        // Bu behind it, with both paws on the handle
        const x = spots[id] - side * 0.75;
        you.x += (x - you.x) * Math.min(1, dt * 9);
        you.z += (PUSH_Z + 0.05 - you.z) * Math.min(1, dt * 9);
        you.face = (side * Math.PI) / 2;
        you.stride += went * 6.2;
        you.pace = went ? 0.8 : 0;
        you.speed = 0;
        walk.wait(dt);
        return true;
    }
    function drop() {
        if (!held) return;
        const was = held.before.join();
        held = undefined;
        if (was !== game.order.join()) {
            effect('clank');
            emit({ type: 'mission' });
        }
        emit({ type: 'desk' });
    }
    function slide(dt: number) {
        game.order.forEach((id, i) => {
            if (held?.id === id) return;
            spots[id] += (slotOf(i) - spots[id]) * Math.min(1, dt * 7);
        });
    }

    /* Bolt */

    function seen() {
        mercy = MERCY;
        effect('caught');
        emit({ type: 'seen' });
        const pushed = !!held;
        if (held) {
            // It slides back to where it was
            game = { ...game, order: held.before };
            held = undefined;
        }
        const touched = pushed || game.order.join() !== rules.START.join();
        doubt++;
        if (doubt >= CAUGHT) {
            desk.say([said.out]);
            desk.after(() => {
                emit({ type: 'cut' });
                doubt = 0;
                walk.put(OUTSIDE, OUTSIDE.face);
                change({ outs: game.outs + 1 });
            }, 1.2);
            return;
        }
        if (touched && !game.asked && game.step === 'push') {
            talk = true;
            desk.say([said.why]);
            desk.open(excuse, () => {
                talk = false;
                doubt = 0;
                mercy = MERCY;
                change({ asked: true });
            });
            return;
        }
        desk.say([said.hands]);
        emit({ type: 'desk' });
    }

    /** He stands before you. */
    const catches = () => doubt >= CAUGHT || talk;

    /* A bottle rolls through */

    const passed = (x: number) =>
        game.order.filter((_, i) => slotOf(i) < x).length;
    function roll(dt: number) {
        if (!trial) return;
        const fault = rules.faultOf(game.order);
        if (trial.wait !== undefined) {
            trial.wait -= dt;
            if (trial.wait > 0) return;
            // Once
            trial.wait = Infinity;
            explain(fault);
            return;
        }
        const before = passed(trial.x);
        trial.x += ROLL * dt;
        if (passed(trial.x) !== before) effect(SOUNDS[game.order[before]], you);
        const end = fault ? slotOf(fault.at) + 1.7 : BELT.x1 - 0.6;
        if (trial.x < end) return;
        trial.x = end;
        trial.wait = LOOK;
        effect(
            fault
                ? WRONG[fault.id]
                : game.step === 'lever'
                  ? 'fanfare'
                  : 'bump',
            you,
        );
    }
    function explain(fault: ReturnType<typeof rules.faultOf>) {
        if (fault) {
            game.missed[fault.id] = (game.missed[fault.id] ?? 0) + 1;
            desk.judge(false, faults[fault.id], {
                waits: true,
                then: () => {
                    trial = undefined;
                },
            });
            return;
        }
        if (game.step === 'lever') return end();
        desk.judge(true, inOrder, {
            waits: true,
            then: () => {
                trial = undefined;
                guard.off('lights');
                doubt = 0;
                change({ step: 'papers' });
                desk.show(briefs.papers);
            },
        });
    }

    /* Three papers */

    function mend() {
        const paper = papers[game.papers];
        desk.open(
            paper,
            () => {
                mishap = undefined;
                effect('print');
                const n = game.papers + 1;
                change(
                    n === papers.length
                        ? { papers: n, step: 'lever' }
                        : { papers: n },
                );
            },
            {
                seconds: game.papers ? SECONDS : undefined,
                late: () => desk.judge(false, late),
                wrong: (pieces) => {
                    if (!pieces.includes(paper.slips[0].when as string)) return;
                    mishap = { id: paper.id, time: 0 };
                    effect(
                        { lift: 'bump', cool: 'steam', test: 'spray' }[
                            paper.id
                        ]!,
                    );
                },
            },
        );
    }

    /* The first good bottle */

    function end() {
        finale = 'rolls';
        emit({ type: 'desk' });
    }
    function close(dt: number) {
        if (!finale) return;
        const { bolt } = guard;
        const goal = { x: 29.6, z: -1.7 };
        if (finale === 'rolls') {
            if (!walkTo(bolt, goal, 3.4, dt)) return;
            finale = 'glad';
            bright = true;
            effect('lights');
            desk.say([said.happy, said.works]);
            desk.after(() => {
                finale = 'prints';
                effect('print', PRINTER);
                // Both run to it
                emit({ type: 'cut' });
                walk.put({ x: 33.6, z: -5.4 }, 2.9);
                Object.assign(bolt, { x: 31.9, z: -5.6 });
                desk.say([said.now, said.locked]);
                desk.after(() => {
                    change({ step: 'done' });
                    emit({ type: 'over' });
                }, 2);
            }, 1);
        } else lookAt(bolt, finale === 'prints' ? PRINTER : you, dt, Math.PI);
    }

    if (game.step === 'plan' && !game.halves.length) desk.show(briefs.plan);

    return {
        walk,
        you,
        desk,
        guard,
        spots,
        get game() {
            return game;
        },
        get held() {
            return held?.id;
        },
        get doubt() {
            return doubt;
        },
        /** What he has muttered last, when its meaning may be seen. */
        get told() {
            return told;
        },
        get mishap() {
            return mishap;
        },
        get finale() {
            return finale;
        },
        /** The bottle on the belt, and how it looks there. */
        get sample(): { x: number; look: Sample } | undefined {
            if (!trial) return;
            const look = rules.sampleAt(game.order, passed(trial.x - 0.2));
            return {
                x: trial.x,
                // Taken out of its box, so you see how it has turned out
                look:
                    look !== 'box'
                        ? look
                        : game.step === 'push'
                          ? 'crooked'
                          : 'lidded',
            };
        },
        /** Steam and water, from a machine at Bu. */
        get jet(): (Jet & { wet: boolean }) | undefined {
            const face = { x: you.x, y: 0.8, z: you.z };
            const fault =
                trial?.wait !== undefined && rules.faultOf(game.order);
            if (fault && (fault.id === 'splash' || fault.id === 'washed'))
                return {
                    from: { x: trial!.x, y: 1.3, z: LINE_Z },
                    to:
                        fault.id === 'splash'
                            ? face
                            : { x: trial!.x, y: 0.3, z: -2.6 },
                    wet: true,
                };
            if (finale && finale !== 'prints' && trial)
                return {
                    from: { x: trial.x, y: 1.3, z: LINE_Z },
                    to: { x: trial.x, y: 3, z: LINE_Z },
                    size: 0.7,
                    wet: false,
                };
            if (!mishap || mishap.time > 1.8 || mishap.id === 'lift') return;
            const x = spots[papers[Math.min(2, game.papers)].at];
            return {
                from: { x, y: 1.5, z: LINE_Z + 0.9 },
                to: face,
                wet: mishap.id === 'test',
            };
        },
        timed(on: boolean) {
            desk.timed(on);
            guard.slow(!on);
        },
        talks: (on: boolean) => desk.talk(on),
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            if (game.step !== 'done') game.time += time;
            if (mishap) mishap.time += time;
            mercy = Math.max(0, mercy - time);
            const still = desk.busy || !!trial || !!finale || doubt >= CAUGHT;
            if (still) {
                walk.step({ ...keys, x: 0, z: 0, jump: false, use: false }, dt);
            } else if (!(game.step === 'push' && push(keys, time)))
                walk.step(keys, dt);
            slide(time);
            roll(time);
            close(time);
            if (catches()) guard.approach(you, time);
            // He waits while you read, and while a bottle rolls.
            if (!still) {
                guard.step(time);
                if (!mercy && guard.sees(you)) seen();
            }
            desk.step(time);
            walk.look();
        },
        get goal() {
            const { step, halves, papers: n } = game;
            if (step === 'plan')
                return t(
                    `Find the old plan · ${halves.length}/2`,
                    `Tìm sơ đồ gốc · ${halves.length}/2 nửa`,
                );
            if (step === 'push')
                return t(
                    'Put six machines in the order of the plan, then pull the lever',
                    'Xếp sáu trạm theo sơ đồ, rồi gạt cần',
                );
            if (step === 'papers')
                return t(
                    `Put the papers of three machines right · ${n}/3`,
                    `Sửa giấy cho ba trạm · ${n}/3`,
                );
            if (step === 'lever')
                return t('Pull the lever once more', 'Gạt cần lần cuối');
        },
        quest,
        get mark() {
            if (desk.busy || trial || finale) return;
            const { step, halves } = game;
            if (step === 'plan') {
                const id = halves.includes('east') ? 'west' : 'east';
                return { ...HALVES[id], y: 1.7 };
            }
            if (step === 'papers')
                return { x: spots[papers[game.papers].at], y: 3.1, z: LINE_Z };
            if (step === 'lever') return { ...LEVER, y: 1.9 };
        },
        get busy() {
            return desk.busy || !!trial || !!finale || doubt >= CAUGHT;
        },
        get done() {
            return game.step === 'done';
        },
        get isNew() {
            return game.step === 'plan' && !game.halves.length;
        },
        get shot(): Run['shot'] {
            if (finale === 'prints')
                return {
                    still: {
                        from: { x: 32.9, y: 3.4, z: -0.4 },
                        at: { x: 33.2, y: 1.5, z: -7.6 },
                    },
                };
            if (trial) {
                const x = Math.max(9, Math.min(27, trial.x));
                return {
                    still: {
                        from: { x, y: 4.6, z: 4.6 },
                        at: { x, y: 1.3, z: LINE_Z },
                    },
                };
            }
            if (catches()) return { talk: guard.bolt };
            if (desk.ask) return { zoom: 0.95 };
            if (game.step === 'plan') return { zoom: 1.2 };
            // All six are in the picture
            const x = MID + Math.max(-7.5, Math.min(7.5, (you.x - MID) * 0.5));
            return {
                still: {
                    from: { x, y: 9.2, z: 9.4 },
                    at: { x, y: 0.1, z: -1.6 },
                },
            };
        },
        get sky() {
            return bright ? SKIES.bright : SKIES.dim;
        },
        get tune() {
            const { step } = game;
            if (bright || finale) return;
            if (step === 'papers' || step === 'lever') return 'work';
            return guard.phase === 'off' ? undefined : 'sneak';
        },
        nudge(): Line | undefined {
            if (game.step === 'plan') return nudges.plan;
            if (game.step === 'push') return nudges.push;
        },
        hidesMeaning: (line: Line) => HIDDEN.has(line.en),
        save: () => rules.store.save(game),
        probe: () => ({
            step: game.step,
            game,
            doubt,
            held: held?.id,
            trial,
            finale,
            ask: desk.ask?.id,
            reads: desk.reads,
            phase: guard.phase,
            at: guard.at,
            next: guard.next,
            bolt: [guard.bolt.x, guard.bolt.z, guard.bolt.face],
            spots,
            far: away(you, guard.bolt),
        }),
        /** What the printer pushes out. */
        printed,
        posts: POSTS,
    };
}
const SOUNDS: Record<StationId, string> = {
    shape: 'bump',
    cool: 'whoosh',
    paint: 'spray',
    test: 'splash',
    lid: 'clank',
    wrap: 'rustle',
};
const WRONG: Record<rules.FaultId, string> = {
    lump: 'bump',
    bubbles: 'pop',
    washed: 'splash',
    splash: 'splash',
    paper: 'rip',
};
