/** Chapter 3, frame by frame: three stories about Monday, four robots at work, and who writes the papers. */
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Line } from '../../../data/types';
import type { Run, Target } from '../../../street/chapter';
import {
    lookAt,
    person,
    stand,
    turnTo,
    walkTo,
    type Person,
} from '../../../street/engine/person';
import { createWalker } from '../../../street/engine/walker';
import { angle, away, within, type Spot } from '../../../street/logic/spot';
import { say, t } from '../kit/ask';
import { createDesk, type DeskEvent } from '../kit/desk';
import type { Tool } from '../kit/helper';
import type { Jet } from '../kit/puffs';
import type { Mood } from '../kit/reword';
import { INSIDE } from '../place/parts';
import {
    briefs,
    guesses,
    jobs,
    nudges,
    ORDER,
    quest,
    question,
    said,
    sheet,
    sheetWhy,
    talks,
    ventWhy,
    type Name,
} from './data';
import {
    BEGIN,
    DOOR_X,
    GATE_X,
    HOMES,
    JET,
    JOBS,
    map,
    OIL,
    PAPER,
    PEOPLE,
    REWORD,
    THINGS,
    WHEEL,
} from './map';
import * as rules from './state';

export type Event = DeskEvent | { type: 'vent' } | { type: 'flash' };
export type HelpRun = ReturnType<typeof createRun>;
type Near = Target &
    (
        | { kind: 'thing'; id: rules.ThingId }
        | { kind: 'person'; id: Name }
        | { kind: 'job' | 'wheel' | 'paper'; id?: undefined }
    );
type Keys = Input & { hold?: boolean };

/** Seconds a robot works, and how long a silly thing stays when it has to be undone. */
const WORK = 1.7;
const UNDO = 4;
const TURN = 2.6;
const FLASH = {
    mood: { ...INSIDE, sky: '#fff6e0', ambientPower: 1.3, sunPower: 1 },
};
const HIDDEN = new Set(Object.values(talks).map(({ tells }) => tells.en));
/** Where you go on after a reload. */
function resume({ step, jobs: n }: rules.State) {
    if (step === 'ask') return BEGIN;
    if (step === 'who') return { x: 11, z: -0.6, face: 0 };
    if (step === 'hall')
        return { x: n ? JOBS[n - 1].free : 21.4, z: -0.6, face: 1.6 };
    if (step === 'wheel') return { x: 39.6, z: -1.6, face: 1.6 };
    return { x: 45.6, z: -0.4, face: 2 };
}

export function createRun(start: rules.State, emit: (event: Event) => void) {
    let game: rules.State = { ...start, missed: { ...start.missed } };
    const desk = createDesk(emit, game.missed);
    const late = game.step !== 'ask' && game.step !== 'who';
    const people = {
        cuc: person(PEOPLE.cuc),
        thoa: person(PEOPLE.thoa),
        vinh: person(PEOPLE.vinh),
        bolt: person(
            late ? { x: resume(game).x - 1.4, z: 0.4, face: 1.5 } : PEOPLE.bolt,
        ),
    };
    const helpers = HOMES.map((home) => person(home));
    /** What you carry to somebody. */
    let holds: rules.ThingId | undefined;
    /** A robot at work: on what, and with which V3. */
    let doing:
        | { job: number; v3: string; tool: Tool; time: number; right: boolean }
        | undefined;
    /** What was done to each of them, until it is right. */
    const looks: Partial<Record<string, { v3: string; time: number }>> = {};
    let rests = 0;
    let puzzled = 0;
    let flash = 0;
    /** Steam from the valve, and where it pushes you. */
    let vent = 0;
    let blown: { to: number; spin: boolean } | undefined;
    let turned = game.step === 'room' || game.step === 'done' ? 1 : 0;
    let finale: 'reads' | 'speaks' | 'jumps' | undefined;
    let printer: Person | undefined;
    let clock = 0;

    function change(to: Partial<rules.State>) {
        game = { ...game, ...to };
        emit({ type: 'mission' });
        emit({ type: 'desk' });
    }
    const effect = (name: string, at: Spot = walk.you) =>
        emit({ type: 'effect', name, at });

    const shut = (x: number): Box => [x - 0.12, x + 0.12, -4, 2, 2.2];
    const walk = createWalker<Near>(map, emit, {
        at: resume(game),
        solids: () => {
            const { step, jobs: n } = game;
            return [
                // Nobody goes into the corridor before the siren
                ...(step === 'ask' || step === 'who'
                    ? [[19.9, 20.1, -4, 2, 1] as const]
                    : []),
                ...(n < 1 ? [shut(DOOR_X)] : []),
                ...(n < 2
                    ? [[JET[0], JET[1], JET[2], JET[3], 1] as const]
                    : []),
                ...(step === 'room' || step === 'done' ? [] : [shut(GATE_X)]),
            ];
        },
        *targets() {
            if (desk.busy || desk.cued || doing || finale || blown) return;
            const { step } = game;
            if (step === 'ask' && !holds)
                for (const id of ORDER)
                    if (!game.asked.includes(id))
                        yield {
                            kind: 'thing',
                            id,
                            ...THINGS[id],
                            y: 1.5,
                            word: 'take',
                            tells: true,
                        };
            if (step === 'ask' && holds) {
                const id = talks[holds].who;
                yield {
                    kind: 'person',
                    id,
                    ...people[id],
                    y: 1.8,
                    tells: true,
                    word: t('Show it and ask', 'Đưa ra và hỏi'),
                };
            }
            if (step === 'who')
                for (const id of Object.keys(guesses) as Name[])
                    yield {
                        kind: 'person',
                        id,
                        ...people[id],
                        y: 1.8,
                        tells: true,
                        word: t('Was it you?', 'Có phải bạn không?'),
                    };
            if (step === 'hall')
                yield {
                    kind: 'job',
                    x: JOBS[game.jobs].x + 0.3,
                    z: -0.9,
                    y: 1.6,
                    tells: true,
                    word: t('Ask a robot', 'Nhờ robot'),
                };
            if (step === 'wheel')
                yield {
                    kind: 'wheel',
                    x: WHEEL.x - 0.5,
                    z: WHEEL.z + 0.9,
                    y: 2.3,
                    tells: true,
                    word: t('Hold to turn', 'Giữ để vặn'),
                    hold: { part: () => turned },
                };
            if (step === 'room')
                yield {
                    kind: 'paper',
                    ...PAPER,
                    y: 1.3,
                    tells: true,
                    word: t('Read', 'Đọc'),
                };
        },
        act(near) {
            if (desk.busy || desk.cued) return;
            if (near.kind === 'thing') {
                holds = near.id;
                effect('pop');
                emit({ type: 'desk' });
            } else if (near.kind === 'person') {
                if (game.step === 'ask') ask();
                else guess(near.id as Name);
            } else if (near.kind === 'job') want();
            else if (near.kind === 'paper') read();
        },
    });
    const { you } = walk;
    you.face = resume(game).face;

    /* Monday */

    function ask() {
        const id = holds!;
        const { ask: asks, tells } = talks[id];
        desk.say([asks, tells]);
        desk.after(() => {
            holds = undefined;
            const asked = [...game.asked, id];
            if (asked.length < ORDER.length) return change({ asked });
            change({ asked, step: 'who' });
            desk.show(briefs.who);
        }, 1);
    }
    function guess(name: Name) {
        const { line, why } = guesses[name];
        desk.say([line]);
        if (name !== 'bolt') {
            game.missed.who = (game.missed.who ?? 0) + 1;
            desk.judge(false, why, {
                face: {
                    who: name,
                    pose:
                        name === 'vinh'
                            ? 'shy'
                            : name === 'cuc'
                              ? 'surprised'
                              : 'confused',
                },
            });
            return;
        }
        desk.judge(true, why, {
            text: question,
            face: { who: 'bolt', pose: 'happy' },
            waits: true,
            then: () => {
                desk.say([said.words, said.pressure]);
                effect('siren');
                desk.after(() => {
                    change({ step: 'hall' });
                    desk.show(briefs.hall);
                }, 1);
            },
        });
    }

    /* The corridor */

    function work(v3: string, tool: Tool, right: boolean) {
        doing = { job: game.jobs, v3, tool, time: 0, right };
        effect('bip');
        emit({ type: 'desk' });
    }
    function slip() {
        raise(rules.SLIP);
    }
    function want() {
        const job = jobs[game.jobs];
        desk.open(job, () => work(job.answer[3], job.tool, true), {
            wrong: (pieces) => {
                slip();
                const silly = job.wrong.find(
                    ({ v3 }) =>
                        pieces.join() ===
                        [job.answer[0], 'have', job.answer[2], v3].join(),
                );
                if (silly) return work(silly.v3, silly.tool, false);
                const at = pieces.indexOf('have');
                if (
                    at >= 0 &&
                    [job.answer[3], ...job.wrong.map(({ v3 }) => v3)].includes(
                        pieces[at + 1],
                    )
                )
                    rests = 3.5;
                else if (at > 0 || pieces.length > 1) {
                    puzzled = 2;
                    effect('bip');
                    const { x, z } = helpers[game.jobs];
                    // The robot says it, not Bolt
                    if (desk.verdict?.why.startsWith('Robot'))
                        desk.say([say('narrator', 'Bip?', 'Bíp?')], {
                            x,
                            y: 1.6,
                            z,
                        });
                }
            },
        });
    }
    function finish() {
        const { job, v3, right } = doing!;
        doing = undefined;
        const { id, wrong } = jobs[job];
        if (right) {
            delete looks[id];
            effect(
                { door: 'gate', pipe: 'clank', floor: 'whoosh', wheel: 'pop' }[
                    id
                ]!,
            );
            const n = job + 1;
            change(
                n === jobs.length ? { jobs: n, step: 'wheel' } : { jobs: n },
            );
            return;
        }
        looks[id] = { v3, time: 0 };
        effect(
            {
                painted: 'spray',
                washed: 'splash',
                removed: 'steam',
                cleaned: 'splash',
                measured: 'zip',
                photographed: 'lights',
                tied: 'rustle',
                wrapped: 'rustle',
            }[v3] ?? 'pop',
        );
        const silly = wrong.find((each) => each.v3 === v3);
        const { x, z } = helpers[job];
        if (silly?.says) desk.say([silly.says], { x, y: 1.6, z });
        if (v3 === 'photographed') {
            flash = 0.3;
            emit({ type: 'flash' });
            slide();
        }
        emit({ type: 'desk' });
    }
    /** Over the oil, and back to where it begins. */
    function slide() {
        blown = { to: JOBS[2].x, spin: true };
        effect('slide');
    }
    function raise(by: number) {
        const { pressure, vents } = rules.press(game.pressure, by);
        game = { ...game, pressure };
        if (!vents) return;
        vent = 2.2;
        effect('steam');
        emit({ type: 'vent' });
        desk.close();
        const n = game.jobs;
        blown = { to: n ? JOBS[n - 1].x : 21.2, spin: false };
        // What is done stays done: behind a door that is open there is room
        change({ vents: game.vents + 1 });
        desk.judge(false, ventWhy, { face: { who: 'thoa', pose: 'busy' } });
    }
    const runs = () =>
        (game.step === 'hall' || game.step === 'wheel') &&
        !desk.reads &&
        !doing &&
        !blown &&
        turned === 0;

    function corridor(keys: Keys, dt: number) {
        for (const look of Object.values(looks)) if (look) look.time += dt;
        for (const id of ['pipe', 'wheel', 'floor'])
            if ((looks[id]?.time ?? 0) > UNDO) delete looks[id];
        rests = Math.max(0, rests - dt);
        puzzled = Math.max(0, puzzled - dt);
        flash = Math.max(0, flash - dt);
        vent = Math.max(0, vent - dt);
        if (runs() && desk.isTimed) raise(dt / rules.NOTCH);
        if (doing) {
            doing.time += dt;
            if (doing.time > WORK) finish();
        }
        if (blown) {
            const by = blown.to - you.x;
            you.x += Math.sign(by) * Math.min(Math.abs(by), 9 * dt);
            if (blown.spin) you.face += 14 * dt;
            if (Math.abs(by) < 0.05) blown = undefined;
        } else if (game.step === 'hall' && game.jobs < 3 && within(OIL, you))
            slide();
        if (game.step !== 'wheel') return;
        if (turned < 1 && keys.hold && walk.near?.kind === 'wheel') {
            const before = turned;
            turned = Math.min(1, turned + dt / TURN);
            if (Math.floor(before * 6) !== Math.floor(turned * 6))
                effect('roll');
            game = { ...game, pressure: game.pressure * (1 - turned) };
            if (turned === 1) {
                game = { ...game, pressure: 0 };
                effect('fanfare');
                people.vinh = person({ x: 37.6, z: -1.9, face: 1.6 });
                people.thoa = person({ x: 36.6, z: -0.9, face: 1.6 });
                people.cuc = person({ x: 35.8, z: -2.4, face: 1.6 });
                desk.say([said.did, said.four]);
                desk.after(() => {
                    effect('gate');
                    change({ step: 'room' });
                }, 1);
            }
        }
    }

    /* The control room */

    function read() {
        finale = 'reads';
        effect('rustle');
        emit({ type: 'desk' });
        desk.after(() => {
            finale = 'speaks';
            effect('print', REWORD);
            desk.say([said.reading]);
            desk.after(() => {
                desk.judge(true, sheetWhy, {
                    head: t('What it has written', 'Nó đã viết gì?'),
                    text: sheet,
                    face: { who: 'reword', pose: 'smirk' },
                    waits: true,
                    then: jump,
                });
            }, 1);
        }, 4.5);
    }
    function jump() {
        finale = 'jumps';
        effect('bump');
        printer = person({ x: REWORD.x, z: -3.4, face: 0 });
        printer.rise = 3;
        people.cuc = person({ x: 45.9, z: 1.5, face: 1.8 });
        clock = 0;
        desk.after(() => {
            desk.say([said.order]);
            desk.after(() => {
                change({ step: 'done' });
                emit({ type: 'over' });
            }, 2.6);
        }, 1.4);
    }
    function flee(dt: number) {
        if (!printer) return;
        clock += dt;
        printer.rise -= 9.8 * dt;
        printer.air = Math.max(0, printer.air + printer.rise * dt);
        if (clock < 0.9) printer.z += dt * 2.2;
        // A look around, and away
        else if (clock < 2.2) turnTo(printer, 0.3, 5, dt);
        else if (printer.x > 38)
            walkTo(
                printer,
                printer.x > 46 ? { x: 45.8, z: 0.4 } : { x: 38, z: -0.6 },
                5.4,
                dt,
            );
        else stand(printer, dt);
    }

    /* Who goes where */

    function crowd(dt: number) {
        const { step, jobs: n } = game;
        const hall = step === 'hall' || step === 'wheel';
        for (const name of ['cuc', 'thoa', 'vinh'] as const)
            if (away(people[name], you) < 7)
                lookAt(people[name], printer ?? you, dt);
            else stand(people[name], dt);
        if (step === 'room' && !finale)
            for (const [i, name] of (
                ['vinh', 'thoa', 'cuc'] as const
            ).entries())
                walkTo(people[name], { x: 45.3, z: 0.5 - i * 1.15 }, 2.6, dt);
        const { bolt } = people;
        if (hall || step === 'room') {
            // Behind you, where no panel hides him
            const to = { x: you.x - 1.3, z: -3 };
            if (away(bolt, to) > 0.5) walkTo(bolt, to, 4, dt);
            else {
                turnTo(bolt, angle(bolt, you), 6, dt);
                stand(bolt, dt);
            }
        } else lookAt(bolt, you, dt);
        helpers.forEach((helper, i) => {
            if (!hall || i !== Math.min(n, 3)) {
                // Done: it waits where it has worked
                return stand(helper, dt);
            }
            const job = JOBS[i];
            const to = doing
                ? { x: job.at.x - (i === 2 ? 1.2 : 0.6), z: job.at.z + 0.7 }
                : { x: job.x + 0.1, z: -2.3 };
            if (away(helper, to) > 0.15) walkTo(helper, to, 6, dt);
            else {
                turnTo(
                    helper,
                    doing ? angle(helper, job.at) : angle(helper, you),
                    8,
                    dt,
                );
                stand(helper, dt);
            }
        });
    }

    if (game.step === 'ask' && !game.asked.length) desk.show(briefs.ask);
    if (late)
        helpers.forEach((helper, i) => {
            if (i < game.jobs)
                Object.assign(helper, { x: JOBS[i].at.x - 1, z: -2.6 });
            else
                Object.assign(helper, {
                    x: JOBS[Math.min(3, game.jobs)].x - 1 - i * 0.2,
                    z: -2.6,
                });
        });

    return {
        walk,
        you,
        desk,
        people,
        helpers,
        get game() {
            return game;
        },
        get holds() {
            return holds;
        },
        get doing() {
            return doing;
        },
        look: (id: string) => looks[id]?.v3,
        get rests() {
            return rests > 0;
        },
        get puzzled() {
            return puzzled > 0;
        },
        get turned() {
            return turned;
        },
        get finale() {
            return finale;
        },
        get printer() {
            return printer;
        },
        get mood(): Mood {
            return finale === 'speaks' ? 'happy' : 'smirk';
        },
        /** Water from the pipe: twice as much without it. */
        get water(): Jet | undefined {
            if (game.jobs > 1) return;
            const wide = looks.pipe?.v3 === 'removed';
            return {
                from: { x: 29.6, y: 1.5, z: -3.5 },
                to: { x: 29.6, y: 0.2, z: 1.7 },
                wide: wide ? 1 : 0.45,
                size: wide ? 1.9 : 1.1,
            };
        },
        get steam(): Jet | undefined {
            if (vent > 0)
                return {
                    from: { x: 42, y: 1.4, z: -1.6 },
                    to: { x: you.x - 4, y: 1, z: -0.6 },
                    wide: 1.6,
                    size: 3.4,
                };
            if (
                game.pressure > 7 &&
                (game.step === 'hall' || game.step === 'wheel')
            )
                return {
                    from: { x: 41.4, y: 3, z: -4.4 },
                    to: { x: 41.4, y: 4.6, z: -4.4 },
                    size: 1.2,
                };
        },
        timed: (on: boolean) => desk.timed(on),
        talks: (on: boolean) => desk.talk(on),
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            if (game.step !== 'done') game.time += time;
            const still =
                desk.busy || desk.cued || !!finale || !!doing || !!blown;
            const turns =
                game.step === 'wheel' &&
                !!keys.hold &&
                walk.near?.kind === 'wheel';
            walk.step(
                still || turns
                    ? { ...keys, x: 0, z: 0, jump: false, use: false }
                    : keys,
                dt,
            );
            if (turns) you.face = angle(you, WHEEL);
            corridor(keys, time);
            crowd(time);
            flee(time);
            desk.step(time);
            walk.look();
        },
        get goal() {
            const { step, asked, jobs: n } = game;
            if (step === 'ask')
                return t(
                    `Ask about Monday · ${asked.length}/3`,
                    `Hỏi chuyện thứ Hai · ${asked.length}/3`,
                );
            if (step === 'who')
                return t(
                    'Who put in the new roll? Go to them',
                    'Ai đã lắp cuộn giấy mới? Tới hỏi người đó',
                );
            if (step === 'hall')
                return t(
                    `Ask robots to clear the way to the control room · ${n}/4`,
                    `Nhờ robot dọn đường tới phòng điều khiển · ${n}/4`,
                );
            if (step === 'wheel')
                return t('Turn the big wheel', 'Vặn cái bánh xe to');
            if (step === 'room')
                return t('See who is writing', 'Xem ai đang viết');
        },
        quest,
        get mark() {
            if (desk.busy || desk.cued || doing || finale || blown) return;
            const { step, asked, jobs: n } = game;
            if (step === 'ask') {
                if (holds) return { ...people[talks[holds].who], y: 2.2 };
                const id = ORDER.find((each) => !asked.includes(each));
                return id && { ...THINGS[id], y: 1.9 };
            }
            if (step === 'hall') return { x: JOBS[n].x + 0.3, y: 2, z: -0.9 };
            if (step === 'wheel' && !turned) return { ...WHEEL, y: 2.6 };
            if (step === 'room') return { ...PAPER, y: 1.7 };
        },
        get busy() {
            return desk.busy || desk.cued || !!finale || !!doing || !!blown;
        },
        get done() {
            return game.step === 'done';
        },
        get isNew() {
            return game.step === 'ask' && !game.asked.length;
        },
        get shot(): Run['shot'] {
            const { step } = game;
            if (finale)
                return {
                    still:
                        finale === 'jumps'
                            ? {
                                  from: { x: 47.6, y: 4.2, z: 6.4 },
                                  at: { x: 47.2, y: 1, z: -1.4 },
                              }
                            : {
                                  from: { x: 49.8, y: 3.4, z: 4.2 },
                                  at: { x: 49.8, y: 2, z: -4 },
                              },
                };
            if (step === 'ask' && holds) {
                const who = people[talks[holds].who];
                if (away(you, who) < 3) return { talk: who };
            }
            if (step === 'hall' && (desk.ask || desk.reads || doing)) {
                const { x } = JOBS[game.jobs];
                return {
                    still: {
                        // The door is seen from the side that you stand on
                        from: { x: x + (game.jobs ? 1 : -3.6), y: 4.8, z: 6.6 },
                        at: { x: x + 0.8, y: 0.4, z: -0.8 },
                    },
                };
            }
            if (step === 'wheel' && turned > 0)
                return {
                    still: {
                        from: { x: 39.6, y: 3.6, z: 4.6 },
                        at: { x: 39.4, y: 1.2, z: -2.4 },
                    },
                };
            if (step === 'room') return { zoom: 1.15 };
            return {};
        },
        get pose() {
            return holds ? { shows: people[talks[holds].who] } : {};
        },
        get sky() {
            return flash > 0 ? FLASH : undefined;
        },
        get tune() {
            const { step } = game;
            if (step === 'hall' || (step === 'wheel' && turned < 1))
                return 'rush';
            return step === 'room' && finale ? 'grand' : undefined;
        },
        nudge(): Line | undefined {
            if (game.step === 'ask') return nudges.ask;
            if (game.step === 'who') return nudges.who;
        },
        hidesMeaning: (line: Line) =>
            HIDDEN.has(line.en) && game.step === 'ask',
        save: () => rules.store.save(game),
        probe: () => ({
            step: game.step,
            game,
            holds,
            doing,
            looks,
            blown,
            turned,
            finale,
            ask: desk.ask?.id,
            reads: desk.reads,
            cued: desk.cued,
        }),
    };
}
