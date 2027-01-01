/** The fourth morning, frame by frame: four floors, a horn, four tapes, and who drums up there. */
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Text } from '../../../../data/types';
import type { Point, Run, Target } from '../../../../street/chapter';
import { person } from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { away, type Spot } from '../../../../street/logic/spot';
import { count, createDesk, type DeskEvent } from '../../place/desk';
import { stroll, trot, type Stroller } from '../../place/move';
import type { Sheep } from '../../place/people';
import { MACHINE, PLAZA, STEP, TOP_Y, UP, WIDE } from '../../place/tower';
import {
    COILS,
    DOORS,
    entry,
    GAP,
    KEYS,
    map,
    MICS,
    noBridge,
    PADS,
    pile,
    RECORDER,
    SHEEP,
    shut,
    START,
    SWITCHES,
    WINDOW,
} from '../data/map';
import {
    asks,
    calls,
    notes,
    nudges,
    results,
    said,
    tapes,
    wrongWord,
    type AskId,
    type TapeId,
} from '../data/talk';
import {
    CLEAR,
    clarity,
    START as SHUT,
    turn,
    type Knobs,
} from '../logic/filter';
import { store, type Game } from '../logic/game';
import { blow, silent } from '../logic/horn';

type Keys = Input & { hold?: boolean };
type Near = Target & {
    kind:
        | 'switch'
        | 'coil'
        | 'key'
        | 'door'
        | 'window'
        | 'sheep'
        | 'pad'
        | 'mics'
        | 'recorder';
    i: number;
};
export type Event = DeskEvent | { type: 'noise'; of: number; loud: number };
export type TowerRun = ReturnType<typeof createRun>;

const FLOORS = 4;
/** One switch alone stays on for so many seconds. */
const FLICKERS = 5;
/** Metres a second that the wind carries you, and how long you may be late. */
const WIND = 9;
const LATE = 0.3;
const SQUARE = {
    from: { x: 74, y: 5.6, z: 38.5 },
    at: { x: 74, y: 1, z: 28 },
};
const REVEAL = {
    from: { x: 74, y: TOP_Y + 4.6, z: 9.4 },
    at: { x: 74, y: TOP_Y + 2.4, z: -5 },
};
/** Near the recorder, a little from above: it stays over the panel. */
const DESK = {
    from: { x: RECORDER.x + 0.6, y: TOP_Y + 3.4, z: 6.2 },
    at: { x: RECORDER.x - 0.2, y: TOP_Y - 0.5, z: -1.2 },
};
const COUNTER = { x: RECORDER.x, y: TOP_Y + 1, z: RECORDER.z };

export function createRun(start: Game, emit: (event: Event) => void) {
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

    let greeted = game.stage !== 'floor' || game.floor > 0 || game.open;
    let telling = false;
    let horn = silent(13);
    /** Seconds without holding on while it blows. */
    let late = 0;
    let holdsOn = false;
    /** The wind has you, and then you sit in the blankets. */
    let flies = false;
    let lies = 0;

    /* What is on the floors */
    let lights: [number, number] =
        game.floor > 0 || game.open ? [99, 99] : [0, 0];
    let ropes: number[] = game.floor === 2 ? [0] : [];
    let bends = 0;
    const tried = new Set<number>(game.solved.includes('keys') ? [0, 1] : []);
    /** Seconds since a door with horns behind it was opened. */
    const fell: [number, number] = [99, 99];
    const sheep: Sheep & { state: 'eats' | 'follows' | 'stands'; pad: number } =
        {
            ...SHEEP,
            y: 3 * UP,
            face: 1,
            stride: 0,
            pace: 0,
            state: 'eats',
            pad: 0,
        };
    let cracked = 0;
    let tunes = false;
    let knobs: Knobs = SHUT;
    let knob = 0;
    /** The tape in the recorder. */
    let reel = Math.min(game.tapes, tapes.length - 1);
    let turned = 0;
    let hiss = 0;
    /** The square acts out the strange rule again, for so many seconds. */
    let acts: { id: TapeId; left: number } | undefined;
    let curtain = game.stage === 'done';
    const noise = person({ x: MACHINE.x, z: MACHINE.z + 0.55, face: 0 });
    noise.y = TOP_Y + 0.72;
    const people: Stroller[] = [0, 1, 2, 3, 4].map((i) => {
        const a = { x: PLAZA[0] + 2 + i * 2.3, z: 27.4 + (i % 2) * 2.4 };
        return {
            who: person({ ...a, face: 0 }),
            way: [a, { x: a.x + (i % 2 ? 2.4 : -1.8), z: a.z + 1 }],
            next: 1,
            wait: i * 0.3,
        };
    });
    const flock: Sheep[] = [0, 1, 2, 3, 4, 5].map((i) => ({
        x: PLAZA[0] + 2.8 + i * 1.9,
        z: 28.6 + (i % 3) * 1.2,
        face: i,
        stride: i,
        pace: 0,
    }));

    function begins(): Spot {
        const { stage, floor, open } = game;
        if (stage === 'floor') {
            if (!floor && !open) return START;
            return open ? { x: floor * STEP + 8.4, z: 0.3 } : entry(floor);
        }
        if (stage === 'top') return { x: 66, z: 0.6 };
        return stage === 'tapes' ? { x: 77, z: 1 } : { x: 74, z: 1.6 };
    }
    const solids = (): Box[] => {
        const { stage, floor, open } = game;
        if (stage !== 'floor') return [];
        return [
            // The second floor has its bridge, the third its window.
            ...(floor === 0 && !open ? [shut(0)] : []),
            ...(floor === 1 && ropes.length !== 1 && !open ? [noBridge] : []),
            ...(floor === 3 && !open ? [shut(3)] : []),
        ];
    };
    const walk = createWalker<Near>(map, emit, {
        at: begins(),
        solids,
        targets,
        act,
    });
    const { you } = walk;
    you.face = 1.5;

    const local = () => you.x - game.floor * STEP;
    function* targets(): Generator<Near> {
        if (telling || desk.asking || tunes || flies || lies > 0) return;
        const { stage, floor, open, solved } = game;
        if (stage === 'top')
            yield {
                kind: 'mics',
                i: 0,
                ...MICS,
                y: TOP_Y + 1.3,
                tells: true,
                word: { en: 'Listen', vi: 'Nghe thử' },
            };
        if (stage === 'tapes')
            yield {
                kind: 'recorder',
                i: 0,
                ...RECORDER,
                y: TOP_Y + 1.3,
                tells: true,
                word: { en: 'Play the tapes', vi: 'Mở băng ghi âm' },
            };
        // Now E is for holding on.
        if (stage !== 'floor' || open || horn.phase !== 'quiet') return;
        const y = floor * UP;
        if (floor === 0)
            for (const [i, at] of SWITCHES.entries())
                if (!lights[i])
                    yield {
                        kind: 'switch',
                        i,
                        id: `${i}`,
                        ...at,
                        y: y + 1.5,
                        tells: true,
                        word: { en: 'Switch on', vi: 'Bật công tắc' },
                    };
        if (floor === 1)
            for (const [i, at] of COILS.entries())
                if (!ropes.includes(i))
                    yield {
                        kind: 'coil',
                        i,
                        id: `${i}`,
                        ...at,
                        y: y + 0.8,
                        tells: true,
                        word: { en: 'Take this rope', vi: 'Lấy dây này' },
                    };
        if (floor === 2 && !solved.includes('keys'))
            for (const [i, at] of KEYS.entries())
                if (!tried.has(i))
                    yield {
                        kind: 'key',
                        i,
                        id: `${i}`,
                        ...at,
                        y: y + 1.5,
                        tells: true,
                        word: { en: 'Try this key', vi: 'Thử chìa này' },
                    };
        if (floor === 2 && solved.includes('keys')) {
            for (const [i, at] of DOORS.entries())
                if (fell[i] > 20)
                    yield {
                        kind: 'door',
                        i,
                        id: `${i}`,
                        ...at,
                        y: y + 1.6,
                        tells: true,
                        word: { en: 'Push this door', vi: 'Đẩy cửa này' },
                    };
            yield {
                kind: 'window',
                i: 0,
                ...WINDOW,
                y: y + 1.7,
                tells: true,
                word: {
                    en: 'Climb out with the rope',
                    vi: 'Buộc dây, trèo ra cửa sổ',
                },
            };
        }
        if (floor === 3) {
            const pad = PADS.findIndex((at) => away(you, at) < 0.75);
            if (sheep.state === 'follows' && pad >= 0)
                yield {
                    kind: 'pad',
                    i: pad,
                    id: `${pad}`,
                    ...PADS[pad],
                    y: y + 1.3,
                    tells: true,
                    word: {
                        en: 'Ask the sheep to stand here',
                        vi: 'Mời cừu đứng đây',
                    },
                };
            else if (sheep.state !== 'follows')
                yield {
                    kind: 'sheep',
                    i: 0,
                    x: sheep.x,
                    z: sheep.z,
                    y: y + 0.9,
                    tells: true,
                    word: { en: 'Call the sheep', vi: 'Gọi cừu đi theo' },
                };
        }
    }

    /** The task of a floor is done: written down, with the reason, and the way is free. */
    function done(i: number) {
        desk.reveal(calls[i].id);
        desk.why('right', results[calls[i].id].right);
        change({ open: true });
    }
    function wrong(i: number) {
        const { id } = calls[i];
        desk.why('wrong', results[id].wrong);
        emit({ type: 'answer', right: false });
        change({ missed: count(game.missed, `floor ${id}`) });
        if (game.missed[`floor ${id}`] > 2) desk.reveal(id);
    }

    function act({ kind, i }: Near) {
        switch (kind) {
            case 'switch':
                lights[i] = FLICKERS;
                effect('clack', you);
                if (!lights.every(Boolean)) return;
                lights = [99, 99];
                effect('ding', you);
                desk.reveal('both');
                desk.why('right', results.both.right);
                desk.play(2.2, () => ask('switches'));
                return;
            case 'coil':
                ropes = [...ropes, i];
                effect('rustle', you);
                if (ropes.length < 2) return;
                bends = 1.6;
                effect('squeak', you);
                wrong(1);
                return;
            case 'key':
                tried.add(i);
                effect('clang', you);
                if (tried.size === KEYS.length)
                    desk.play(0.9, () => ask('keys'));
                else desk.why('hint', notes.clank);
                return;
            case 'door':
                fell[i] = 0;
                effect('clang', you);
                effect('burst', you);
                wrong(2);
                return;
            case 'window':
                done(2);
                telling = true;
                effect('rustle', you);
                desk.play(1.6, () => {
                    emit({ type: 'cut' });
                    telling = false;
                    climb(3);
                    walk.put(entry(3), 1.5);
                });
                return;
            case 'sheep':
                sheep.state = 'follows';
                effect('baa', you);
                return;
            case 'pad':
                sheep.state = 'stands';
                sheep.pad = i;
                desk.say([said.sheep]);
                effect('baa', you);
                return;
            case 'mics':
                effect('storm', you);
                ask('mics');
                return;
            case 'recorder':
                listen();
        }
    }
    function ask(id: AskId) {
        desk.ask(asks[id], ({ right }) => {
            if (!right) return;
            change({ solved: [...game.solved, id] });
            if (id === 'switches')
                desk.play('said', () => change({ open: true }));
            if (id === 'keys') desk.play('said', call);
            if (id === 'mics')
                desk.play('said', () => change({ stage: 'tapes' }));
        });
    }

    /* The way up */

    function call() {
        desk.hear(calls[game.floor]);
        // You hear it to the end, the first time.
        if (horn.phase === 'quiet') horn = silent(Math.max(horn.left, 7));
    }
    function climb(floor: number) {
        if (floor === FLOORS) {
            desk.hush();
            change({ stage: 'top', open: false });
            return;
        }
        change({ floor, open: false });
        desk.hush();
        // On the third floor there are two keys to try first.
        if (floor !== 2 || game.solved.includes('keys')) desk.play(0.5, call);
    }
    function wind(keys: Keys, dt: number) {
        const { horn: next, turns } = blow(horn, dt);
        horn = next;
        if (turns && horn.phase === 'breath') {
            late = 0;
            effect('breath', you);
        }
        if (turns && horn.phase === 'blows') {
            effect('horn', you);
            const { heard } = desk;
            if (heard && desk.talking && !desk.knows(heard.id)) {
                emit({ type: 'hush' });
                desk.why('hint', notes.noisy);
            }
        }
        holdsOn = horn.phase !== 'quiet' && !!keys.hold;
        if (horn.phase !== 'blows' || flies) return;
        late = keys.hold ? 0 : late + dt;
        if (late < LATE) return;
        flies = true;
        effect('whoosh', you);
    }
    /** Half a floor back, into the blankets. What you have done stays done. */
    function fly(dt: number) {
        const to = pile(game.floor);
        you.x = Math.max(to.x, you.x - WIND * dt);
        if (you.x < game.floor * STEP + WIDE - 0.3)
            you.z += (to.z - you.z) * Math.min(1, dt * 4);
        you.y +=
            (map.place.groundAt(you.x, you.z) + 0.5 - you.y) *
            Math.min(1, dt * 10);
        you.face += dt * 9;
        if (you.x > to.x + 0.02) return;
        flies = false;
        lies = 0.9;
        you.z = to.z;
        effect('drop', you);
        desk.why('hint', notes.blown);
        // The bridge has to be passed once more, with the rope in your hand.
        horn = silent();
    }

    function floors(dt: number) {
        const { floor, open } = game;
        if (floor === 0 && !open && !lights.every((left) => left > 90))
            lights = lights.map((left) => {
                const next = Math.max(0, left - dt);
                if (left > 0 && !next) {
                    effect('clack', you);
                    wrong(0);
                }
                return next;
            }) as [number, number];
        if (bends > 0) {
            bends -= dt;
            if (bends <= 0) ropes = [];
        }
        for (const i of [0, 1]) fell[i] += dt;
        if (
            floor === 1 &&
            !open &&
            ropes.length === 1 &&
            local() > GAP[1] - STEP + 0.3
        )
            done(1);
        if (floor === 3) buttons(dt);
        // Up the stairs, and you are there.
        if (open && you.x > (floor + 1) * STEP + 0.5) climb(floor + 1);
    }
    function buttons(dt: number) {
        if (sheep.state === 'follows' && away(sheep, you) > 0.95)
            trot(sheep, you, 2.8, dt);
        else if (sheep.state === 'stands')
            trot(sheep, { x: PADS[sheep.pad].x, z: PADS[sheep.pad].z }, 2, dt);
        else sheep.pace *= 0.85;
        sheep.eats = sheep.state === 'eats';
        if (game.open) return;
        const pressed = PADS.map(
            (at) =>
                away(you, at) < 0.7 ||
                (sheep.state === 'stands' && away(sheep, at) < 0.4),
        );
        if (pressed.every(Boolean)) {
            effect('door', you);
            effect('ding', you);
            done(3);
            return;
        }
        const one = pressed.some(Boolean) && sheep.state !== 'stands';
        if (one && !cracked) effect('squeak', you);
        if (!one && cracked > 0.4 && sheep.state === 'eats') wrong(3);
        cracked = one ? cracked + dt : 0;
    }

    /* The tapes */

    function listen() {
        tunes = true;
        emit({ type: 'tune' });
        tape();
    }
    function tape() {
        knobs = SHUT;
        knob = 0;
        reel = game.tapes;
        desk.hear(tapes[reel].heard);
    }
    const clear = () => clarity(knobs, tapes[reel].knobs);
    function filter(keys: Keys, dt: number) {
        if (acts || telling) return;
        if (keys.x) knobs = turn(knobs, knob, keys.x * dt * 0.42);
        const way = Math.sign(keys.z);
        if (way && way !== turned) {
            knob = Math.max(0, Math.min(2, knob + way));
            effect('clack', you);
        }
        turned = way;
        // What is left of the noise, one after the other
        hiss -= dt;
        if (hiss > 0) return;
        hiss = 0.45;
        const { knobs: best } = tapes[reel];
        const of = Math.floor(walk.clock / 0.45) % 3;
        const loud = Math.min(
            3,
            Math.round(Math.abs(knobs[of] - best[of]) * 6),
        );
        if (loud) emit({ type: 'noise', of, loud });
    }
    /** You heard this word. */
    function word(i: number) {
        if (!tunes || acts || telling || clear() < CLEAR) return;
        const { heard, words, why } = tapes[reel];
        const right = words[i] === heard.cover;
        emit({ type: 'answer', right });
        if (!right) {
            change({ missed: count(game.missed, `tape ${heard.id}`) });
            desk.why('wrong', wrongWord);
            acts = { id: heard.id, left: 4.2 };
            desk.say([said.listen]);
            return;
        }
        desk.reveal(heard.id);
        desk.why('right', why);
        change({ tapes: game.tapes + 1 });
        telling = true;
        desk.play(4.6, () => {
            telling = false;
            if (game.tapes < tapes.length) return tape();
            tunes = false;
            desk.hush();
            change({ stage: 'end' });
            end();
        });
    }
    function end() {
        telling = true;
        emit({ type: 'tune' });
        desk.play(
            [said.tips],
            [said.backwards],
            [said.drums],
            () => {
                effect('storm', you);
                walk.put({ x: 74, z: 0.6 }, Math.PI);
            },
            1.2,
            [said.hello],
            0.2,
            () => {
                curtain = true;
                effect('whoosh', you);
            },
            1.3,
            [said.what],
            () => effect('storm', you),
            1.8,
            () => {
                change({ stage: 'done' });
                emit({ type: 'over' });
            },
        );
    }

    /* The page was loaded again */
    for (const { id } of calls.slice(
        0,
        game.stage === 'floor' ? game.floor + Number(game.open) : FLOORS,
    ))
        desk.reveal(id);
    if (
        game.stage === 'floor' &&
        greeted &&
        !game.open &&
        (game.floor !== 2 || game.solved.includes('keys'))
    )
        desk.play(0.8, call);
    if (game.stage === 'end') {
        telling = true;
        desk.play(0.6, end);
    }

    const plaza = (dt: number) => {
        if (!acts) return;
        acts.left -= dt;
        for (const one of people)
            if (acts.id === 'walk') stroll(one, true, dt, 1.5);
        if (acts.left <= 0) acts = undefined;
    };
    const names: readonly Text[] = [
        {
            en: 'The door is shut, and there are two switches',
            vi: 'Cửa đóng, mà có hai công tắc',
        },
        {
            en: 'A gap in the floor, and two ropes',
            vi: 'Sàn bị hở, mà có hai sợi dây',
        },
        {
            en: 'Two doors, and two keys on the wall',
            vi: 'Hai cánh cửa, hai chìa khoá trên tường',
        },
        {
            en: 'The door is shut, and there are two buttons',
            vi: 'Cửa đóng, mà có hai cái nút',
        },
    ];

    return {
        walk,
        you,
        desk,
        noise,
        sheep,
        people,
        flock,
        get game() {
            return game;
        },
        get horn() {
            return horn;
        },
        /** The horn counts here. */
        get windy() {
            return (
                game.stage === 'floor' && greeted && !telling && !desk.asking
            );
        },
        get holdsOn() {
            return holdsOn;
        },
        get lights() {
            return lights;
        },
        get ropes() {
            return ropes;
        },
        get bends() {
            return bends;
        },
        get tried() {
            return tried;
        },
        fell,
        get cracked() {
            return cracked;
        },
        get curtain() {
            return curtain;
        },
        get acts() {
            return acts?.id;
        },
        /** The panel with the knobs. */
        get tuner() {
            if (!tunes || acts) return;
            return {
                tape: reel,
                knobs,
                knob,
                clear: clear(),
                solved: telling,
            };
        },
        word,

        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            const { stage } = game;
            if (stage !== 'done') game = { ...game, time: game.time + time };
            desk.step(time);
            if (!greeted) {
                greeted = true;
                telling = true;
                desk.play(0.8, [said.rule], [said.angry], [said.hold], () => {
                    telling = false;
                    call();
                });
            }
            plaza(time);
            const windy =
                stage === 'floor' && !telling && !desk.asking && lies <= 0;
            if (windy && !flies) wind(keys, time);
            if (flies) {
                walk.wait(time);
                fly(time);
                walk.look();
                return;
            }
            lies = Math.max(0, lies - time);
            const still =
                !!desk.asking ||
                telling ||
                tunes ||
                holdsOn ||
                lies > 0 ||
                stage === 'done' ||
                stage === 'end';
            walk.step(
                still
                    ? {
                          ...keys,
                          x: 0,
                          z: 0,
                          jump: false,
                          run: false,
                          use: false,
                      }
                    : keys,
                time,
            );
            if (stage === 'floor') floors(time);
            if (tunes) filter(keys, time);
            walk.look();
        },

        // What the street reads
        get quest(): Text {
            return {
                en: 'Who covers the words with drums?',
                vi: 'Ai đánh trống át lời cô Yến?',
            };
        },
        get goal(): Text | undefined {
            const { stage, floor, open, tapes: n } = game;
            if (stage === 'done' || stage === 'end' || telling) return;
            if (stage === 'floor')
                return open
                    ? {
                          en: `Up the stairs · floor ${floor + 1}/4 done`,
                          vi: `Lên cầu thang · xong tầng ${floor + 1}/4`,
                      }
                    : {
                          en: `${names[floor].en}. Do what Mr. Kien says · ${floor}/4`,
                          vi: `${names[floor].vi}. Làm theo lời chú Kiên · ${floor}/4`,
                      };
            if (stage === 'top')
                return {
                    en: 'The voice goes through these microphones. Listen',
                    vi: 'Giọng cô Yến đi qua hai cái micro này. Nghe thử',
                };
            return tunes
                ? {
                      en: `Take the noise away until you hear the word · ${n}/4`,
                      vi: `Lọc bớt tiếng ồn tới khi nghe rõ từ bị mất · ${n}/4`,
                  }
                : {
                      en: `Find out what Ms. Yen really read: play the tapes · ${n}/4`,
                      vi: `Xem cô Yến thật sự đọc gì: mở băng ghi âm · ${n}/4`,
                  };
        },
        get mark(): Point | undefined {
            const { stage, floor, open, solved } = game;
            if (telling || desk.asking || tunes) return;
            if (stage === 'top') return { ...MICS, y: TOP_Y + 1.6 };
            if (stage === 'tapes') return { ...COUNTER, y: TOP_Y + 1.6 };
            if (stage !== 'floor') return;
            if (open)
                return {
                    x: (floor + 1) * STEP + 0.6,
                    y: (floor + 1) * UP + 0.8,
                    z: 0,
                };
            // What there is to touch first. What to do with it, he says.
            if (floor === 2 && !solved.includes('keys'))
                return { x: 35, y: floor * UP + 2, z: -3.6 };
        },
        get busy() {
            return !!desk.asking || telling || tunes;
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return (
                game.stage === 'floor' &&
                !game.floor &&
                !game.open &&
                !game.solved.length
            );
        },
        get shot(): Run['shot'] {
            if (acts) return { still: SQUARE };
            if (curtain) return { still: REVEAL };
            if (tunes) return { still: DESK };
            return { zoom: game.stage === 'floor' ? 1.06 : 1.15 };
        },
        get tune() {
            return game.stage === 'done' || curtain ? 'orchestra' : 'tiptoe';
        },
        talks: (on: boolean) => desk.talks(on),
        nudge: () =>
            game.stage === 'floor' && !game.open
                ? game.floor === 3 && sheep.state === 'eats'
                    ? nudges.sheep
                    : nudges.floor
                : undefined,
        save: () => store.save(game),
        probe: () => ({
            game,
            y: you.y,
            horn,
            holdsOn,
            flies,
            lies,
            lights,
            ropes,
            tried: [...tried],
            sheep: [sheep.x, sheep.z, sheep.state],
            knobs,
            knob,
            best: tapes[reel].knobs,
            clear: clear(),
            tunes,
            acts: acts?.id,
            curtain,
            asking: desk.asking?.id,
            heard: desk.heard?.id,
            reason: desk.reason?.text.en,
            plays: desk.plays,
            talking: desk.talking,
            telling,
        }),
    };
}
