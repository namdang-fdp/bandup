/** The boss, frame by frame: four rounds against the sand, a minute nobody knows, and the sea. */
import type { Input } from '@/features/town/engine/player';
import type { Line, Text } from '../../../../data/types';
import type {
    Point,
    Run,
    StreetEvent,
    Target,
} from '../../../../street/chapter';
import {
    lookAt,
    person,
    stand,
    type Person,
} from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { away, type Spot } from '../../../../street/logic/spot';
import { createWait } from '../../../../street/play-boss/engine/part';
import type { Seen } from '../../place/components/riders';
import { createAsking } from '../../place/engine/asking';
import type { TrainLook } from '../../place/engine/look';
import { closeUp } from '../../place/engine/view';
import { SKIES } from '../../place/sky';
import { miss } from '../../play-1/logic/game';
import {
    AT_CLOCK,
    BACK,
    BEFORE,
    BEGIN,
    BELT,
    BENCH,
    CLOCK,
    GATE_X,
    GIANT,
    map,
    READS,
    ROUND,
    SHORE,
    SPOTS,
    WIDE,
} from '../data/map';
import {
    cards,
    drills,
    early,
    fullOf,
    GATES,
    goals,
    lanesOf,
    MINUTES,
    ordered,
    PAPERS,
    questions,
    questionsIn,
    quest,
    said,
    speak,
    thoughts,
    times,
    words,
    type CardId,
    type Drill,
    type SpotId,
} from '../data/talk';
import {
    DEBT,
    firstWrong,
    forward,
    laneOf,
    practised,
    rightCards,
    roundOf,
    SECONDS,
    SLOW,
    store,
    turned,
    WHISTLE,
    type Boss,
} from '../logic/game';

export type Keys = Input & { hold?: boolean };
export type Phase =
    | 'opens'
    | 'rules'
    /* 1 */
    | 'take'
    | 'read'
    /* 2 */
    | 'catch'
    | 'study'
    | 'order'
    /* 3 */
    | 'run'
    | 'back'
    | 'grab'
    /* 4 */
    | 'letter'
    | 'ask'
    | 'clock'
    | 'speak'
    /* He turns, or you have done it */
    | 'turn'
    | 'won'
    | 'drill'
    /* The end */
    | 'nice'
    | 'beach'
    | 'photo'
    | 'piece'
    | 'apple'
    | 'over';
type Who = 'quang' | 'khoa' | 'an';

/** Sand from the ceiling: a shadow first. */
export type Column = Spot & { t: number };
export const COLUMN = { warns: 1, falls: 1.35, gone: 2.3, wide: 0.75 };
const COLUMNS = 7;
/** Seconds until a paper is down. */
export const FALLS = 2.2;
/** The floor, in metres a second: against you, and with you. */
const FLOW = { against: 1.5, with: -3.2 };
const WEST = -Math.PI / 2;
const TIMED: Partial<Record<Phase, true>> = {
    read: true,
    study: true,
    letter: true,
    ask: true,
};

export type Near = Target & { kind: 'paper' | 'page' | 'spot' };
export type Event =
    StreetEvent | { type: 'cut' } | { type: 'tune' } | { type: 'over' };

export function createRun(
    start: Boss,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    let game = start;
    let phase: Phase = 'opens';
    let talks = false;
    let timed = true;
    /** Seconds until the sand is up, and how long that takes. */
    let left = 0;
    let total = 1;
    let sand = 0;
    /** Seconds the falling sand has cost. */
    let debt = 0;
    /** Seconds in this phase. */
    let since = 0;
    let columns: Column[] = [];
    let dropped = 0;
    let hit = false;
    let dazed = 0;
    let whistled = false;
    /** How often he has turned, and how far he is with it. */
    let turns = 0;
    let turn = 1;
    const sheet = { ...ROUND[0], y: 1.1 };
    let flight = 0;
    let rests = 0;
    let slots: (CardId | undefined)[] = Array(5).fill(undefined);
    let tries = 0;
    let flow = FLOW.against;
    let boost = 0;
    let fell = 0;
    let from = 0;
    let shows: number | undefined;
    let small = 0;
    let rolled = 0;
    let flashed = 0;
    let lesson: readonly Drill[] = [];
    const giant = { x: GIANT.x, z: GIANT.z };

    const wait = createWait(() => talks);
    let then: (() => void) | undefined;
    const after = (most: number, to: () => void, least = 0.4) => {
        then = to;
        wait.for(most, least);
    };
    const people: Record<Who, Person> = {
        quang: person({ x: SHORE.x + 1.5, z: -0.5, face: 0.2 }),
        khoa: person({ x: SHORE.x + 3.9, z: 1.3, face: -1.3 }),
        an: person({ x: BENCH.x + 0.1, z: BENCH.z + 0.1, face: 0.3 }),
    };
    const change = (to: Boss) => {
        game = to;
        emit({ type: 'mission' });
    };
    const say = (...lines: readonly Line[]) => emit({ type: 'say', lines });
    const effect = (name: string, at: Spot = you) =>
        emit({ type: 'effect', name, at });
    const asking = createAsking({
        emit,
        missed: () => game.missed,
        onMiss: (id) => {
            change(miss(game, id));
            if (phase === 'ask') lose();
        },
    });
    const enter = (to: Phase) => {
        phase = to;
        since = 0;
        emit({ type: 'tune' });
    };
    const hurry = (seconds: number) => {
        total = seconds * (timed ? 1 : SLOW);
        left = total;
    };
    const walks = () =>
        phase === 'take' ||
        phase === 'read' ||
        phase === 'catch' ||
        phase === 'run';
    const isDown = () => phase === 'take' && since >= FALLS;

    const walk = createWalker<Near>(map, emit, {
        at: BEGIN,
        *targets(): Generator<Near> {
            const at = { tells: true };
            if (isDown())
                yield {
                    kind: 'paper',
                    ...READS[game.step],
                    y: 0.7,
                    ...at,
                    word: words.take,
                };
            if (phase === 'read') {
                const { spots, word } = PAPERS[game.step];
                for (const id of Object.keys(spots) as SpotId[])
                    yield { kind: 'spot', id, ...SPOTS[id], ...at, word };
            }
            if (phase === 'catch')
                yield {
                    kind: 'page',
                    x: sheet.x,
                    z: sheet.z,
                    y: sheet.y + 0.5,
                    ...at,
                    word: words.page,
                };
        },
        act(near) {
            if (near.kind === 'paper') read();
            else if (near.kind === 'spot') doIt(near.id as SpotId);
            else study();
        },
    });
    const { you } = walk;
    you.face = BEGIN.face;

    /* He turns */

    function lose(note?: Text) {
        if (note) asking.why(note, false, 14);
        change(turned(game));
        turns++;
        turn = 0;
        effect('flip', giant);
        effect('slam', giant);
        const now = phase;
        enter('turn');
        if (game.drill !== undefined) {
            asking.drop();
            say(said.night);
            after(9, practise, 3.4);
            return;
        }
        after(
            3,
            () => {
                enter(now);
                if (now === 'read') again();
                if (now === 'ask') hurry(SECONDS.question);
            },
            2.1,
        );
    }
    /** Three short ones, next to An. */
    function practise() {
        emit({ type: 'cut' });
        walk.put({ x: BENCH.x + 1.9, z: BENCH.z - 0.5 }, -0.7);
        Object.assign(people.an, person({ ...BENCH, face: 0.5 }));
        lesson = drills(roundOf(game.stage));
        enter('drill');
        asking.why(thoughts.drill, undefined, 9);
        drill();
    }
    function drill() {
        const now = lesson[game.drill ?? 0];
        const done = () =>
            after(
                6,
                () => {
                    change(practised(game));
                    if (game.drill !== undefined) return drill();
                    emit({ type: 'cut' });
                    begin();
                },
                3.4,
            );
        if (now.pick) asking.choose(now.pick, done);
        else if (now.ask) asking.question(now.ask, done);
        emit({ type: 'tune' });
    }

    /* 1. Read, then do */

    function take() {
        columns = [];
        dropped = 0;
        hit = false;
        debt = 0;
        enter('take');
        if (game.step === 0) asking.why(thoughts.one, undefined, 9);
    }
    function read() {
        effect('page');
        columns = [];
        asking.hush();
        enter('read');
        again();
    }
    /** The same paper, with all its time. */
    function again() {
        whistled = false;
        since = 0;
        hurry(SECONDS.paper - debt);
        debt = 0;
    }
    function doIt(id: SpotId) {
        const paper = PAPERS[game.step];
        const soon = game.step === 0 && id === 'red' && !whistled;
        if (id !== paper.right || soon) {
            effect('empty');
            change(miss(game, `paper${game.step}`));
            lose(soon ? early : paper.spots[id]);
            return;
        }
        asking.why(
            {
                en: paper.spots[id]!.en,
                vi: paper.spots[id]!.vi,
            },
            true,
            9,
        );
        effect(game.step === 2 ? 'light' : 'coin', SPOTS[id]);
        enter('won');
        after(
            5,
            () => {
                change(forward(game));
                if (game.stage === 'one') take();
                else begin();
            },
            3.2,
        );
    }
    /** Something heavy from above, where you are or where you go. */
    function storm(time: number) {
        for (const each of columns) {
            const was = each.t;
            each.t += time;
            if (was < COLUMN.warns && each.t >= COLUMN.warns)
                effect('sand', each);
            const falls = each.t >= COLUMN.warns && each.t < COLUMN.falls;
            if (!falls || hit || away(you, each) > COLUMN.wide) continue;
            hit = true;
            dazed = 0.9;
            debt = DEBT;
            effect('thud');
            effect('slam');
            asking.why(thoughts.sand, undefined, 7);
        }
        columns = columns.filter(({ t }) => t < COLUMN.gone);
        if (phase !== 'take' || game.step === 0 || dropped >= COLUMNS) return;
        if (since < 0.4 + dropped * 0.85) return;
        // One where you stand, one on your way
        const to = READS[game.step];
        const far = Math.max(0.1, away(you, to));
        const on = dropped % 2 ? Math.min(2.4, far) : 0;
        columns.push({
            x: you.x + ((to.x - you.x) / far) * on + (random() - 0.5) * 0.5,
            z: you.z + ((to.z - you.z) / far) * on + (random() - 0.5) * 0.5,
            t: 0,
        });
        dropped++;
    }

    /* 2. What happened first? */

    function study() {
        effect('page');
        asking.hush();
        enter('study');
        hurry(SECONDS.page);
    }
    function order() {
        slots = Array(5).fill(undefined);
        enter('order');
        asking.why(thoughts.order, undefined, 12);
    }
    /** The card goes to the first empty place. */
    function place(id: CardId) {
        const at = slots.indexOf(undefined);
        if (phase !== 'order' || at < 0 || slots.includes(id)) return false;
        slots = slots.map((each, i) => (i === at ? id : each));
        return true;
    }
    function takeBack(at: number) {
        if (phase !== 'order' || !slots[at]) return false;
        slots = slots.map((each, i) => (i === at ? undefined : each));
        return true;
    }
    /** Right ones stay. */
    function check() {
        if (phase !== 'order' || slots.includes(undefined)) return;
        const wrong = firstWrong(slots);
        if (wrong) {
            const keep = rightCards(slots);
            slots = slots.map((id, i) => (keep[i] ? id : undefined));
            change(miss(game, 'order'));
            lose(cards[wrong].note);
            return { right: false };
        }
        asking.why(ordered, true, 10);
        effect('coin');
        enter('won');
        after(
            8,
            () => {
                change(forward(game));
                begin();
            },
            5,
        );
        return { right: true };
    }

    /* 3. The running floor */

    function chase(keys: Keys, time: number) {
        const gate = GATE_X[game.step];
        if (phase === 'back') {
            fell = Math.min(1, fell + time / 1.1);
            const k = 1 - (1 - fell) ** 2;
            you.x = from + (gate + BACK - 1 - from) * k;
            you.face = WEST + k * Math.PI * 4;
            walk.wait(time);
            if (fell < 1) return;
            you.face = WEST;
            enter('run');
            return;
        }
        walk.step(keys, time);
        boost = Math.max(0, boost - time);
        flow = boost ? FLOW.with : FLOW.against;
        you.x = Math.min(gate + BACK, you.x + flow * time);
        if (you.x > gate + 0.35) return;
        const word = lanesOf(game.step, tries)[laneOf(you.z)];
        const { answer, why, wrong, vi } = GATES[game.step];
        if (word !== answer) {
            tries++;
            from = you.x;
            fell = 0;
            change(miss(game, `gate${game.step}`));
            asking.why(wrong, false, 12);
            effect('back');
            enter('back');
            return;
        }
        effect('coin');
        asking.why(why, true, 8);
        say({ who: 'bu', en: fullOf(GATES[game.step]), vi });
        tries = 0;
        boost = 1.7;
        change(forward(game));
        if (game.stage === 'three') return;
        enter('grab');
        after(5, caught, 2.6);
    }
    function caught() {
        effect('punch');
        emit({ type: 'cut' });
        begin();
    }

    /* 4. The letter */

    function ask() {
        enter('ask');
        question();
    }
    function question() {
        const pick = questions[game.step];
        asking.choose(
            {
                ...pick,
                options: pick.options.map((option) =>
                    option.right
                        ? {
                              ...option,
                              note: {
                                  en: option.note.en,
                                  vi: `“${questionsIn[pick.id]}” ${option.note.vi}`,
                              },
                          }
                        : option,
                ),
            },
            () => {
                enter('won');
                effect('coin');
                after(
                    7,
                    () => {
                        change(forward(game));
                        if (game.stage === 'four') ask();
                        else begin();
                    },
                    4,
                );
            },
        );
        hurry(SECONDS.question);
    }
    function clock() {
        enter('clock');
        asking.why(thoughts.clock, undefined, 10);
        asking.choose(times, () => {
            effect('bell', CLOCK);
            change(forward(game));
            enter('won');
            after(7, tell, 4);
        });
    }
    function tell() {
        enter('speak');
        asking.choose(speak, () => {
            change(forward(game));
            after(9, nice, 4);
        });
    }
    /** The same panel for all: this one also sets the hands. */
    const panel = Object.create(asking, {
        say: {
            value(index: number) {
                if (asking.pick?.id === times.id) {
                    shows = MINUTES[index];
                    effect('tread2', CLOCK);
                }
                return asking.say(index);
            },
        },
    }) as typeof asking;

    /* The sea */

    function nice() {
        asking.hush();
        enter('nice');
        effect('tada', giant);
        say(said.nice);
        after(
            9,
            () => {
                emit({ type: 'cut' });
                beach();
            },
            4.5,
        );
    }
    function beach() {
        walk.put({ x: SHORE.x - 0.2, z: 0.9 }, 0.9);
        Object.assign(people.an, person({ x: SHORE.x - 2, z: 0, face: 0.5 }));
        enter('beach');
        effect('waves');
        say(said.ticket, said.window);
        after(
            12,
            () => {
                effect('waves');
                say(said.sea, said.louder);
                after(13, photo, 4);
            },
            3,
        );
    }
    function photo() {
        enter('photo');
        say(said.smile);
        after(
            10,
            () => {
                effect('flash');
                flashed = 0.3;
                after(1.6, piece, 1.5);
            },
            3.4,
        );
    }
    function piece() {
        enter('piece');
        say(said.piece, said.didnt, said.apple);
        after(
            20,
            () => {
                enter('apple');
                effect('slam');
                say(said.tiny);
                after(9, over, 6.5);
            },
            5,
        );
    }
    function over() {
        enter('over');
        change(forward(game));
        emit({ type: 'over' });
    }

    /** Every round from its beginning, and where you were after a reload. */
    function begin() {
        const { stage, step } = game;
        asking.drop();
        columns = [];
        Object.assign(giant, GIANT);
        if (game.drill !== undefined) return practise();
        switch (stage) {
            case 'rules':
                enter('opens');
                say(said.nobody, said.fast);
                after(12, () => enter('rules'), 4);
                break;
            case 'one':
                if (phase !== 'won')
                    walk.put(
                        step ? { x: READS[step].x - 4, z: 1 } : BEGIN,
                        BEGIN.face,
                    );
                take();
                break;
            case 'two':
                walk.put({ x: 10, z: 1.5 }, 0.6);
                enter('catch');
                asking.why(thoughts.two, undefined, 10);
                break;
            case 'three':
                emit({ type: 'cut' });
                tries = boost = 0;
                walk.put({ x: GATE_X[step] + BACK - 0.5, z: 0 }, WEST);
                giant.x = GATE_X[step] - 4;
                giant.z = 0;
                enter('run');
                asking.why(thoughts.three, undefined, 11);
                break;
            case 'four':
                walk.put(BEFORE, 2.2);
                if (step) return ask();
                enter('letter');
                asking.why(thoughts.four, undefined, 10);
                hurry(SECONDS.letter);
                break;
            case 'clock':
                walk.put(AT_CLOCK, 0.2);
                clock();
                break;
            case 'speak':
                walk.put(AT_CLOCK, 0.9);
                shows = 41;
                tell();
                break;
            case 'end':
                walk.put(BEFORE, 2.2);
                shows = 41;
                nice();
                break;
            case 'done':
                walk.put({ x: SHORE.x - 0.2, z: 0.9 }, 0.9);
                Object.assign(
                    people.an,
                    person({ x: SHORE.x - 2, z: 0, face: 0.5 }),
                );
                phase = 'over';
                rolled = 1;
        }
    }
    begin();

    function tooLate() {
        if (phase === 'study') return order();
        if (phase === 'letter') {
            ask();
            asking.why(thoughts.asks, undefined, 9);
            return;
        }
        if (phase === 'ask') change(miss(game, questions[game.step].id));
        else change(miss(game, `paper${game.step}`));
        lose(thoughts.late);
    }
    /** From one place to the next, and a rest at each of them. */
    function flies(time: number) {
        const to = ROUND[flight];
        const far = away(sheet, to);
        if (far < 0.1) {
            rests += time;
            sheet.y = Math.max(0.5, sheet.y - time);
            if (rests < 1.5) return;
            rests = 0;
            flight = (flight + 1) % ROUND.length;
            effect('wind', sheet);
            return;
        }
        const by = Math.min(1, (time * 2.9) / far);
        sheet.x += (to.x - sheet.x) * by;
        sheet.z += (to.z - sheet.z) * by;
        sheet.y += (1.2 - sheet.y) * Math.min(1, time * 3);
    }
    const isOnBelt = () =>
        phase === 'run' || phase === 'back' || phase === 'grab';
    const isOnBeach = () =>
        phase === 'beach' ||
        phase === 'photo' ||
        phase === 'piece' ||
        phase === 'apple' ||
        phase === 'over';

    return {
        walk,
        you,
        people,
        asking: panel,
        giant,
        sheet,
        place,
        takeBack,
        check,
        get game() {
            return game;
        },
        get phase() {
            return phase;
        },
        /** Enter under the rules or under something you have read. */
        next() {
            if (phase === 'rules') {
                change(forward(game));
                begin();
            } else if (phase === 'study' || phase === 'letter') tooLate();
        },
        /** How high the sand is, from 0 to 1. */
        get sand() {
            return sand;
        },
        get isTimed() {
            return !!TIMED[phase];
        },
        get columns(): readonly Column[] {
            return columns;
        },
        /** How far the paper has come down. */
        get falls() {
            return phase === 'take' ? Math.min(1, since / FALLS) : undefined;
        },
        get whistled() {
            return phase === 'read' && game.step === 0 && whistled;
        },
        get spots(): readonly SpotId[] {
            return phase === 'read'
                ? (Object.keys(PAPERS[game.step].spots) as SpotId[])
                : [];
        },
        /** The last lamp is on. */
        get isLit() {
            return (
                game.stage !== 'rules' &&
                (game.stage !== 'one' ||
                    game.step > 2 ||
                    (game.step === 2 && phase === 'won'))
            );
        },
        get slots(): readonly (CardId | undefined)[] {
            return slots;
        },
        get lanes() {
            return phase === 'run' ? lanesOf(game.step, tries) : undefined;
        },
        get flow() {
            return phase === 'back' ? 4 : phase === 'grab' ? -2 : flow;
        },
        /** How often he has turned, with the part of the last one. */
        get turned() {
            return turns - 1 + turn;
        },
        /** He has the hands of the clock. */
        get holds() {
            return ['rules', 'one', 'two', 'three'].includes(game.stage);
        },
        get shows() {
            return shows;
        },
        get small() {
            return small;
        },
        get isOnBeach() {
            return isOnBeach();
        },
        get rolled() {
            return phase === 'apple' || phase === 'over' ? rolled : undefined;
        },
        get drill() {
            return phase === 'drill' ? lesson[game.drill ?? 0] : undefined;
        },
        seen(who: Who): Seen | undefined {
            const at = people[who];
            if (isOnBeach()) {
                const jumps = phase === 'photo' || phase === 'over';
                if (who === 'khoa')
                    return {
                        at,
                        pose: phase === 'photo' ? 'reaches' : 'calm',
                    };
                if (phase === 'apple')
                    return { at, pose: 'shocked', face: 'open' };
                return { at, pose: jumps ? 'cheers' : 'calm' };
            }
            if (who === 'an' && !isOnBelt())
                return {
                    at,
                    pose: 'sits',
                    face: phase === 'turn' ? 'open' : 'smile',
                };
        },
        timed(on: boolean) {
            if (on === timed) return;
            timed = on;
            const k = on ? 1 / SLOW : SLOW;
            total *= k;
            left *= k;
        },
        talks(on: boolean) {
            talks = on;
            asking.talks(on);
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            if (phase !== 'over') game = { ...game, time: game.time + time };
            since += time;
            asking.step(time);
            if (wait.step(time)) {
                const now = then;
                then = undefined;
                now?.();
            }
            turn = Math.min(1, turn + time / 1.5);
            if (phase === 'nice') small = Math.min(1, small + time * 0.4);
            if (phase === 'apple') rolled = Math.min(1, rolled + time / 7);
            dazed = Math.max(0, dazed - time);
            flashed = Math.max(0, flashed - time);

            if (phase === 'run' || phase === 'back') chase(keys, time);
            else if (phase === 'grab')
                walk.step(
                    { ...keys, x: -1, z: 0, run: true, jump: false },
                    time,
                );
            else if (walks() && !dazed) walk.step(keys, time);
            else walk.wait(time);
            if (phase === 'take' || columns.length) storm(time);
            if (phase === 'catch') flies(time);
            if (isOnBelt()) {
                const to =
                    phase === 'grab' ? BELT.x0 + 2 : GATE_X[game.step] - 4;
                giant.x += (to - giant.x) * Math.min(1, time * 1.6);
            }
            if (TIMED[phase]) {
                left -= time;
                // Nobody finds the red door before its whistle.
                if (
                    phase === 'read' &&
                    game.step === 0 &&
                    !whistled &&
                    since >= WHISTLE
                ) {
                    whistled = true;
                    effect('whistle');
                    emit({ type: 'tune' });
                }
                if (left <= 0) tooLate();
            }
            const up = TIMED[phase] ? 1 - left / total : 0;
            sand += (up - sand) * Math.min(1, time * 4);
            for (const who of ['quang', 'khoa', 'an'] as const) {
                const one = people[who];
                if (isOnBeach() && phase !== 'apple' && who !== 'khoa')
                    lookAt(one, phase === 'photo' ? people.khoa : you, time);
                else stand(one, time);
            }
            walk.look();
        },

        // What the street reads
        quest,
        get goal(): Text | undefined {
            if (phase === 'drill') return goals.drill;
            if (isOnBelt())
                return phase === 'grab' ? goals.four : goals.three(game.step);
            switch (game.stage) {
                case 'one':
                    return phase === 'take' && game.step && columns.length
                        ? goals.storm
                        : goals.one(game.step);
                case 'two':
                    return phase === 'catch' ? goals.page : goals.order;
                case 'four':
                    return goals.four;
                case 'clock':
                case 'speak':
                    return goals.clock;
                case 'end':
                    return goals.end;
            }
        },
        get mark(): Point | undefined {
            if (phase === 'take') return { ...READS[game.step], y: 1.2 };
            if (phase === 'catch') return { ...sheet, y: sheet.y + 0.8 };
        },
        get busy() {
            return !walks();
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'rules';
        },
        get shot(): Run['shot'] {
            switch (phase) {
                case 'run':
                case 'back':
                    return { zoom: 1.3 };
                case 'grab':
                    return { zoom: 1 };
                case 'opens':
                case 'rules':
                case 'study':
                case 'order':
                case 'letter':
                case 'ask':
                    return closeUp({ x: 12.4, y: 1.5, z: -2 }, 11, {
                        pitch: 0.26,
                    });
                case 'turn':
                case 'nice':
                    return closeUp({ x: GIANT.x - 0.6, y: 1.8, z: -2.8 }, 9, {
                        pitch: 0.2,
                    });
                case 'clock':
                case 'speak':
                    return closeUp({ x: CLOCK.x + 1, y: 1.3, z: -4 }, 7.5, {
                        pitch: 0.2,
                    });
                case 'drill':
                    return closeUp(
                        { x: BENCH.x + 1, y: 0.2, z: BENCH.z },
                        5.5,
                        { pitch: 0.5 },
                    );
                case 'beach':
                case 'photo':
                case 'piece':
                    return closeUp({ x: SHORE.x + 0.9, y: 1, z: 0.2 }, 7.5, {
                        pitch: 0.2,
                    });
                case 'apple':
                case 'over':
                    // The last card covers the left.
                    return closeUp(
                        {
                            x: SHORE.x - (phase === 'over' ? 2.6 : -0.4),
                            y: 1.6,
                            z: -1,
                        },
                        12,
                        {
                            pitch: 0.24,
                        },
                    );
            }
            if (phase === 'won' && game.stage !== 'one')
                return game.stage === 'speak'
                    ? closeUp({ x: CLOCK.x + 1, y: 1.3, z: -4 }, 7.5, {
                          pitch: 0.2,
                      })
                    : closeUp({ x: 12.4, y: 1.5, z: -2 }, 11, { pitch: 0.26 });
            return { zoom: 1.3 };
        },
        get pose() {
            return {
                shows: phase === 'piece' ? { x: you.x, z: 9 } : undefined,
                digs: dazed > 0,
            };
        },
        get sky() {
            if (isOnBelt()) return SKIES.back;
            if (flashed) return SKIES.flash;
            if (isOnBeach() || phase === 'drill') return SKIES.day;
            return SKIES.evening;
        },
        get tune() {
            if (isOnBeach() || phase === 'nice') return 'sea';
            if (phase === 'drill' || phase === 'opens' || phase === 'rules')
                return 'film';
            if (phase === 'clock' || phase === 'speak') return 'film';
            return isOnBelt() || phase === 'take' || phase === 'read'
                ? 'last'
                : 'sly';
        },
        get train(): TrainLook {
            return {
                minutes:
                    shows === 41 &&
                    ['speak', 'end', 'done'].includes(game.stage)
                        ? 41
                        : 40,
                speed: 0,
                dark: false,
                hands: false,
            };
        },
        /** To read is what he asks of you; what is said has its meaning. */
        hidesMeaning: () => false,
        save: () => store.save(game),
        probe: () => ({
            game,
            phase,
            left,
            total,
            sand,
            since,
            whistled,
            columns: columns.length,
            sheet: { ...sheet },
            slots,
            lanes: phase === 'run' ? lanesOf(game.step, tries) : undefined,
            pick: asking.pick?.id,
            asking: asking.ask?.id,
            near: walk.near?.kind,
            what: walk.near?.id,
            reason: asking.reason?.text.en,
            clock: walk.clock,
            wide: WIDE,
            ...you,
        }),
    };
}
export type BossRun = ReturnType<typeof createRun>;
