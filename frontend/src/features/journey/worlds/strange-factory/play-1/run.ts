/** Chapter 1, frame by frame: three doors, a belt that gets faster, and four reports. */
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
import { away } from '../../../street/logic/spot';
import { t } from '../kit/ask';
import { createDesk, type DeskEvent } from '../kit/desk';
import type { Goods } from '../kit/things';
import {
    briefs,
    doors,
    goals,
    itemOf,
    nudges,
    quest,
    reports,
    said,
    sign,
    WRONG,
    type DoorId,
} from './data';
import {
    ARMS,
    BEGIN,
    BELT,
    BUTTON,
    CUC,
    DOOR_Z,
    DOORS,
    GATE,
    GLASS,
    map,
    MIDDLE,
    postOf,
    SPEAKER,
    THOA,
    WATCHES,
} from './map';
import * as rules from './state';

export type Event = DeskEvent | { type: 'jam' };
export type GoodsRun = ReturnType<typeof createRun>;
type Near = Target &
    (
        | { kind: 'door'; id: DoorId }
        | {
              kind: 'cuc' | 'thoa' | 'goods' | 'button' | 'post' | 'sheet';
              id?: undefined;
          }
    );

/** Seconds between two things, so there is time to read why. */
const PAUSE = 3;
const JAMMED = 5;
/** Metres a thing rolls before the words about the last one go away. */
const READ = 4.5;
/** Where you go on after a reload. */
const RESUME: Record<rules.Step, { x: number; z: number; face: number }> = {
    gate: BEGIN,
    cuc: { x: 12.4, z: 1.6, face: Math.PI },
    thoa: { x: 7, z: -1.4, face: Math.PI },
    belt: { x: 24, z: 0, face: Math.PI },
    report: { x: 22, z: 0, face: Math.PI },
    sheet: { x: 35, z: 0, face: Math.PI },
    done: { x: 36, z: 0, face: Math.PI },
};

export function createRun(start: rules.State, emit: (event: Event) => void) {
    let game: rules.State = { ...start, missed: { ...start.missed } };
    const desk = createDesk(emit, game.missed);
    const cuc = person(CUC);
    const thoa = person(
        game.step === 'gate' || game.step === 'cuc' || game.step === 'thoa'
            ? THOA
            : WATCHES,
    );
    /** The box that comes out of the blue door: seconds since then. */
    let box = Infinity;
    /** What is on the belt: where it is, and whether you have tried to pull it. */
    let on: { id: Goods; x: number; tried: boolean } | undefined;
    let wait = 1;
    let jam = 0;
    /** How far the belt has rolled. */
    let went = 0;
    /** Something flies from the belt to the floor. */
    let flying: { id: Goods; from: number; time: number } | undefined;
    /** Water runs out of the bottle of Mrs. Cuc. */
    let pours = false;
    /** Bolt behind the glass. */
    let guard: Person | undefined;
    let reading = false;

    function change(to: Partial<rules.State>) {
        game = { ...game, ...to };
        emit({ type: 'mission' });
        emit({ type: 'desk' });
    }
    /** One object, so the key over it rides along. */
    const ware: Near = {
        kind: 'goods',
        x: 0,
        z: BELT.z + 0.35,
        y: 2.15,
        tells: true,
        word: t('Pull it out', 'Kéo ra'),
    };
    const effect = (name: string, at: { x: number; z: number } = walk.you) =>
        emit({ type: 'effect', name, at });

    const shut = (id: DoorId): Box => {
        const { x, w } = DOORS[id];
        return [x - w / 2, x + w / 2, DOOR_Z - 0.12, DOOR_Z + 0.12, 2];
    };
    const walk = createWalker<Near>(map, emit, {
        at: RESUME[game.step],
        solids: () => [
            shut('blue'),
            shut('big'),
            ...(game.step === 'gate' ? [shut('small')] : []),
        ],
        *targets() {
            const { step } = game;
            if (step === 'gate')
                for (const id of ['blue', 'big', 'small'] as const)
                    yield {
                        kind: 'door',
                        id,
                        x: DOORS[id].x,
                        z: DOOR_Z + 0.3,
                        y: 1.6,
                        tells: true,
                        word: t('Try this door', 'Thử cửa này'),
                    };
            if (step === 'cuc')
                yield {
                    kind: 'cuc',
                    ...cuc,
                    y: 1.7,
                    word: 'talk',
                    tells: true,
                };
            if (step === 'thoa' && !desk.cued)
                yield {
                    kind: 'thoa',
                    ...thoa,
                    y: 1.8,
                    word: 'talk',
                    tells: true,
                };
            if (step === 'belt' && on && !on.tried)
                yield Object.assign(ware, { x: on.x });
            if (
                step === 'belt' &&
                on &&
                !desk.isTimed &&
                on.x === MIDDLE &&
                !isFirst()
            )
                yield {
                    kind: 'button',
                    ...BUTTON,
                    y: 1.2,
                    tells: true,
                    word: t('Let it go by', 'Cho chạy qua'),
                };
            if (step === 'report' && !desk.reads)
                yield {
                    kind: 'post',
                    ...postOf(game.reports),
                    y: 1.7,
                    tells: true,
                    word: t('Report it', 'Báo lỗi'),
                };
            if (step === 'sheet' && !reading)
                yield {
                    kind: 'sheet',
                    ...postOf(3),
                    y: 1.7,
                    word: 'take',
                    tells: true,
                };
        },
        act(near) {
            if (desk.busy || desk.cued) return;
            if (near.kind === 'door') knock(near.id);
            else if (near.kind === 'cuc') {
                pours = true;
                effect('splash', cuc);
                desk.say([said.cuc]);
                change({ step: 'thoa' });
            } else if (near.kind === 'thoa') {
                desk.say([said.until, said.look, said.labels]);
                desk.after(() => {
                    change({ step: 'belt' });
                    desk.show(briefs.belt);
                });
            } else if (near.kind === 'goods') pull();
            else if (near.kind === 'button') {
                effect('clank');
                on!.x += 0.01;
            } else if (near.kind === 'post') report();
            else read();
        },
    });
    const { you } = walk;
    you.face = RESUME[game.step].face;

    /* The gate */

    function knock(id: DoorId) {
        const { why, line } = doors[id];
        if (id === 'small') {
            effect('door');
            desk.judge(true, why, {
                text: sign,
                waits: true,
                face: { who: 'bolt', pose: 'happy' },
                then: () => change({ step: 'cuc' }),
            });
            return;
        }
        effect('speaker', SPEAKER);
        if (id === 'blue') {
            box = 0;
            effect('slide');
        } else effect('locked');
        desk.judge(false, why, { face: { who: 'bolt', pose: 'cross' } });
        desk.say([line!], SPEAKER);
    }
    /** The box slides out to here, with Bu before it. */
    const boxZ = () => DOOR_Z - 0.9 + Math.min(1, box / 0.9) * 2.6;

    /* The belt */

    const isFirst = () => game.pulled.length + game.passed.length === 0;
    function pull() {
        if (!on) return;
        const { id, x } = on;
        const { fine, why, label, vi } = itemOf(id);
        effect('pull');
        if (fine) {
            on.tried = true;
            game.missed[id] = (game.missed[id] ?? 0) + 1;
            desk.judge(false, `${why}`, {
                text: { en: label, vi: '' },
                face: { who: 'thoa', pose: 'confused' },
            });
            desk.say([said.fine]);
            return;
        }
        flying = { id, from: x, time: 0 };
        on = undefined;
        wait = PAUSE;
        desk.judge(true, why, {
            text: { en: label, vi },
            face: { who: 'thoa', pose: 'happy' },
        });
        change(rules.pull(game));
    }
    function pass() {
        const { id } = on!;
        const { fine, why, label, vi } = itemOf(id);
        on = undefined;
        wait = PAUSE;
        const { state, jam: stuck } = rules.pass(game);
        if (fine)
            desk.judge(true, why, {
                text: { en: label, vi },
                face: { who: 'thoa', pose: 'happy' },
            });
        else {
            game.missed[id] = (game.missed[id] ?? 0) + 1;
            effect('slam', { x: BELT.x1, z: BELT.z });
            desk.judge(
                false,
                `Món này phải kéo ra, lát nữa nó quay lại. ${why}`,
                {
                    text: { en: label, vi: '' },
                    face: { who: 'thoa', pose: 'confused' },
                },
            );
        }
        if (stuck) {
            jam = JAMMED;
            effect('siren');
            emit({ type: 'jam' });
        }
        change(state);
    }
    function roll(dt: number) {
        if (flying) {
            flying.time += dt;
            if (flying.time > 0.7) flying = undefined;
        }
        if (game.step !== 'belt' || desk.reads) return;
        if (jam > 0) {
            jam -= dt;
            return;
        }
        if (wait > 0) {
            wait -= dt;
            went += dt * 0.6;
            return;
        }
        if (rules.isChecked(game)) {
            change({ step: 'report' });
            desk.show(briefs.report);
            return;
        }
        on ??= { id: game.queue[0], x: BELT.x0 + 0.4, tried: false };
        const speed = (BELT.x1 - BELT.x0) / rules.secondsFor(game.pace);
        const stops = isFirst() || !desk.isTimed;
        const before = on.x;
        on.x += speed * dt;
        // The first one waits for you, and every one when there is no clock.
        if (stops && before <= MIDDLE && on.x >= MIDDLE && !on.tried) {
            on.x = MIDDLE;
            return;
        }
        went += speed * dt;
        // What was said about the last one is read by now.
        if (on.x > BELT.x0 + READ && !on.tried) desk.clear();
        if (on.x >= BELT.x1 - 0.2) pass();
    }

    /* The reports */

    function report() {
        const i = game.reports;
        desk.open(reports[i], () => {
            effect('fold', ARMS[i]);
            const n = i + 1;
            change(
                n === reports.length
                    ? { reports: n, step: 'sheet' }
                    : { reports: n },
            );
        });
    }
    function read() {
        reading = true;
        effect('rustle');
        desk.say([said.sheet]);
        emit({ type: 'desk' });
        desk.after(() => {
            reading = false;
            guard = person({
                x: GLASS.x1 + 1,
                z: GLASS.z - 1,
                face: -Math.PI / 2,
            });
            // She is at the window too
            Object.assign(thoa, { x: 40.9, z: -5.8, face: 2.6 });
            desk.say([said.bolt]);
            desk.after(() => {
                change({ step: 'done' });
                emit({ type: 'over' });
            }, 3);
        }, 2);
    }

    /** Past the window, and a look inside. */
    function watch(bolt: Person, dt: number) {
        const x = GLASS.x0 + 2;
        if (bolt.x > x) walkTo(bolt, { x, z: bolt.z }, 1.5, dt);
        else {
            turnTo(bolt, 0, 5, dt);
            stand(bolt, dt);
        }
    }
    function crowd(dt: number) {
        if (game.step === 'gate') return;
        if (guard) {
            lookAt(thoa, guard, dt, Math.PI);
            watch(guard, dt);
            return;
        }
        lookAt(cuc, you, dt);
        if (
            game.step === 'belt' ||
            game.step === 'report' ||
            game.step === 'sheet'
        ) {
            if (away(thoa, WATCHES) > 0.1) walkTo(thoa, WATCHES, 3.4, dt);
            else if (on && game.step === 'belt')
                lookAt(thoa, { x: on.x, z: BELT.z }, dt, Math.PI);
            else lookAt(thoa, you, dt, Math.PI);
        } else lookAt(thoa, you, dt);
    }

    if (game.step === 'gate') desk.show(briefs.gate);
    if (game.step === 'belt' && isFirst()) desk.show(briefs.belt);

    return {
        walk,
        you,
        desk,
        cuc,
        thoa,
        get game() {
            return game;
        },
        get guard() {
            return guard;
        },
        get on() {
            return on;
        },
        get went() {
            return went;
        },
        get flying() {
            return flying;
        },
        get pours() {
            return pours;
        },
        get reading() {
            return reading;
        },
        get boxAt() {
            return box < 2.6 ? boxZ() : undefined;
        },
        get jammed() {
            return jam > 0;
        },
        /** This one still does what its paper says. */
        works: (i: number) =>
            game.step !== 'sheet' && game.step !== 'done' && game.reports <= i,
        timed: (isOn: boolean) => desk.timed(isOn),
        talks: (isOn: boolean) => desk.talk(isOn),
        step(keys: Input, dt: number) {
            const time = Math.min(dt, 0.05);
            if (game.step !== 'done') game.time += time;
            box += time;
            const still = desk.busy || reading || !!guard || box < 0.9;
            walk.step(
                still ? { ...keys, x: 0, z: 0, jump: false, use: false } : keys,
                dt,
            );
            if (box < 0.9) you.z = Math.max(you.z, boxZ() + 0.75);
            roll(time);
            crowd(time);
            desk.step(time);
            walk.look();
        },
        get goal() {
            switch (game.step) {
                case 'belt':
                    return t(
                        `Pull what is wrong off the belt · ${game.pulled.length}/${WRONG}`,
                        `Kéo món sai ra khỏi băng chuyền · ${game.pulled.length}/${WRONG}`,
                    );
                case 'report':
                    return t(
                        `Report it to stop the arms · ${game.reports}/4`,
                        `Báo lỗi để tắt từng cánh tay · ${game.reports}/4`,
                    );
                case 'done':
                    return;
                default:
                    return goals[game.step];
            }
        },
        quest,
        get mark() {
            const { step } = game;
            if (desk.busy || guard) return;
            if (step === 'cuc') return { ...cuc, y: 2.1 };
            if (step === 'thoa' && !desk.cued) return { ...thoa, y: 2.2 };
            if (step === 'belt' && on) return { x: on.x, y: 2.5, z: BELT.z };
            if (step === 'report') return { ...postOf(game.reports), y: 2 };
            if (step === 'sheet' && !reading) return { ...postOf(3), y: 2 };
        },
        get busy() {
            return desk.busy || reading || !!guard;
        },
        get done() {
            return game.step === 'done';
        },
        get isNew() {
            return game.step === 'gate';
        },
        get shot(): Run['shot'] {
            const { step } = game;
            if (guard)
                return {
                    still: {
                        from: { x: 42.4, y: 3.2, z: 0.6 },
                        at: { x: 42.2, y: 1.5, z: -8 },
                    },
                };
            if (step === 'gate') return { still: GATE };
            if (step === 'cuc' && away(you, cuc) < 2.5) return { talk: cuc };
            if (step === 'thoa' && away(you, thoa) < 4) return { talk: thoa };
            if (step === 'belt' && on && Math.abs(on.x - you.x) < 7) {
                // Both are in the picture, and the thing is under its label.
                const x = on.x + Math.max(-3, Math.min(3, you.x - on.x)) / 2;
                return {
                    still: {
                        from: { x, y: 3.9, z: 4.1 },
                        at: { x, y: 1.3, z: BELT.z + 0.5 },
                    },
                };
            }
            if (step === 'report' && (desk.ask || desk.reads)) {
                // The arm, and what it has made
                const { x } = ARMS[Math.min(3, game.reports)];
                return {
                    still: {
                        from: { x, y: 5.4, z: 7 },
                        at: { x, y: 0.1, z: 0.5 },
                    },
                };
            }
            return {};
        },
        get tune() {
            return game.step === 'belt' || game.step === 'report'
                ? 'work'
                : undefined;
        },
        nudge(): Line | undefined {
            if (game.step === 'gate') return nudges.gate;
            if (game.step === 'belt') return nudges.belt;
        },
        things: () => (on ? [{ x: on.x, y: 1, z: BELT.z, size: 0.6 }] : []),
        save: () => rules.store.save(game),
        probe: () => ({
            step: game.step,
            game,
            on,
            ask: desk.ask?.id,
            reads: desk.reads,
            cued: desk.cued,
            talks: desk.talks,
        }),
    };
}
