import type { Input } from '@/features/town/engine/player';
import { ease } from '@/features/town/engine/player';
import type { Line, Text } from '../../../../data/types';
import type {
    Point,
    Run,
    StreetEvent,
    Target,
} from '../../../../street/chapter';
import { lookAt, stand, walkTo } from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { angle, away, within, type Spot } from '../../../../street/logic/spot';
import { createAsker } from '../../place/ask';
import { createCue, type Cue } from '../../place/cue';
import { createFlights, handsOf, type Spin } from '../../place/fly';
import {
    between,
    bodyOf,
    faceTo,
    folk,
    type Folk,
    type FolkId,
    type WithFolk,
} from '../../place/folk';
import { funTargets } from '../../place/fun';
import { createNotes } from '../../place/notes';
import { doorOf, roomArea } from '../../place/spots';
import {
    AT_TABLE,
    CAT_STEPS,
    catAt,
    CRATE,
    crowd,
    EGGS_HOME,
    KIKI_AT,
    map,
    MIRROR_HOME,
    people,
    PLAY,
    STRAW,
    TABLE,
    upstairs,
} from '../data/map';
import {
    answers,
    isNoMistake,
    names,
    said,
    turns,
    type AnswerId,
    type TurnId,
} from '../data/talk';
import {
    CAT_WAIT,
    FULL,
    isHunting,
    isNew,
    isThere,
    LOW,
    spill,
    store,
    turnOf,
    wavesAt,
    type Saved,
} from '../logic/game';

export type Event =
    | StreetEvent
    | { type: 'hud' }
    | { type: 'asked'; id: TurnId }
    | { type: 'answered'; id: TurnId; right: boolean }
    | { type: 'caught' }
    | { type: 'paw' }
    | { type: 'chosen'; right: boolean }
    | { type: 'fun'; id: string }
    | { type: 'kiki' };
type Near = Target & {
    kind: 'folk' | 'tell' | 'water' | 'table' | 'fun';
    id: string;
};
export type ItemId = 'mirror' | 'eggs' | 'ball' | 'tank' | 'egg';

const SCOOP = 2;
const first = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function createRun(game: Saved, emit: (event: Event) => void) {
    const begins = isNew(game);
    const asker = createAsker(turns, game.missed);
    const notes = createNotes(() => emit({ type: 'hud' }));
    const say = (lines: readonly Line[]) => emit({ type: 'say', lines });
    const cue = createCue((line) => say([line]));
    const flights = createFlights<ItemId>();
    const folks = {} as Record<FolkId, Folk>;
    for (const id of Object.keys(people) as FolkId[])
        folks[id] = folk(
            { ...people[id], ...(begins ? crowd[id] : {}) },
            people.binh.y,
        );
    if (!begins) folks.linh.y = people.linh.y;
    /** Where somebody goes now, and how fast. */
    const ways: Partial<Record<FolkId, { to: Spot; speed: number }>> = {};
    let partner: FolkId | undefined;
    let leaves = 0;
    let hunger = CAT_WAIT;
    /** Something went wrong in a funny way: what, and how long it is still to be seen. */
    let prank: { says: string; left: number } | undefined;
    /** The paw in the tank. */
    let paw: number | undefined;
    let waves = 0;
    let scooped = 0;
    let warned = false;
    /** How far behind the cat is, on the way up. */
    const hunter = { x: 17.5, z: 2.1, y: people.sau.y, stride: 0, rest: 4 };
    let choosing = false;
    let camera: 'kiki' | undefined;
    let last: Line = said.free;
    const home = (who: FolkId) => people[who];
    const hint = (line: Line): Cue[] => {
        last = line;
        return [line, () => emit({ type: 'hud' })];
    };
    const has = (id: TurnId) => game.done.includes(id);

    /** What is still to happen before the next order can be given. */
    function prepare() {
        const next = turnOf(game);
        if (game.part !== 'line' || !next) return;
        switch (next.id) {
            case 'mirror-1':
                if (begins && !game.done.length)
                    for (const id of ['minh', 'sau', 'linh'] as const)
                        ways[id] = { to: home(id), speed: 2.6 };
                cue.play(begins ? 6.5 : 0.6, ...hint(said.free));
                break;
            case 'mirror-2':
                cue.play(1.6, ...hint(said.ready));
                break;
            case 'eggs':
                cue.play(2.8, ...hint(said.wet));
                break;
            case 'ball':
                game.cat = Math.max(game.cat, 2);
                cue.play(
                    1.9,
                    () =>
                        flights.send(
                            'eggs',
                            () => handsOf(folks.sau),
                            () => handsOf(folks.linh),
                            { high: 1.2, long: 1.1 },
                        ),
                    1.3,
                    said.cat,
                    ...hint(said.ball),
                );
                break;
            case 'label':
                cue.play(2.6, ...hint(said.label));
                break;
            case 'tank':
                cue.play(
                    3.2,
                    () =>
                        flights.send(
                            'tank',
                            () => handsOf(folks.binh, 0.5, 0.42),
                            () => handsOf(folks.sau, 0.5, 0.42),
                            { high: 0.25, long: 1.8 },
                        ),
                    1.9,
                    ...hint(said.heavy),
                );
        }
    }
    function startCarry() {
        game.part = 'carry';
        hunter.rest = 4;
        cue.play(said.slowly);
        notes.show({
            kind: 'note',
            head: { en: 'Carry it together', vi: 'Cùng khiêng' },
            text: {
                en: 'Walk, do not run. Water that spills is gone.',
                vi: 'đi thường, đừng giữ Shift. Chạy là nước sóng ra ngoài, mà đứng lâu thì mèo đuổi kịp.',
            },
        });
        emit({ type: 'mission' });
        emit({ type: 'hud' });
    }
    function fetchTank() {
        ways.linh = { to: { x: 19.2, z: 1 }, speed: 3.2 };
        cue.play(3.4, startCarry);
    }

    function* targets(): Generator<Near> {
        if (game.part === 'line') {
            const next = turnOf(game);
            for (const who of Object.keys(people) as FolkId[]) {
                const { x, y, z } = folks[who];
                const isHolder = next?.whom === who;
                if (isHolder && cue.busy) continue;
                yield {
                    kind: isHolder ? 'tell' : 'folk',
                    id: who,
                    x,
                    y,
                    z,
                    over: 1.55,
                    tells: true,
                    word: isHolder
                        ? {
                              en: `Tell ${names[who].en} what to do`,
                              vi: `Bảo ${names[who].vi}`,
                          }
                        : {
                              en: `Talk to ${names[who].en}`,
                              vi: `Nói chuyện với ${names[who].vi}`,
                          },
                };
            }
            for (const each of funTargets(['muc'])) yield each as Near;
            return;
        }
        if (game.part !== 'carry') return;
        if (game.level < LOW)
            yield {
                kind: 'water',
                id: 'water',
                ...walk.you,
                y: walk.you.y,
                over: 1.6,
                tells: true,
                word: { en: 'Fill the tank', vi: 'Giữ để múc nước vào bể' },
                hold: { part: () => scooped / SCOOP },
            };
        else if (away(walk.you, AT_TABLE) < 2.2)
            yield {
                kind: 'table',
                id: 'table',
                ...TABLE,
                over: 0.9,
                tells: true,
                word: { en: 'Put the tank down', vi: 'Đặt bể cá xuống' },
            };
    }
    function act(near: Near) {
        if (near.kind === 'fun') return emit({ type: 'fun', id: near.id });
        if (near.kind === 'table') {
            flights.send(
                'tank',
                () => tankAt(),
                () => TABLE,
                { long: 0.6, high: 0.2 },
            );
            game.part = 'whose';
            game.level = Math.max(game.level, LOW);
            notes.hide();
            for (const id of ['sau', 'minh', 'binh'] as const)
                ways[id] = { to: upstairs[id], speed: 3.4 };
            cue.play(0.9, said.whose, openChoice);
            faceTo(walk.you, TABLE);
            return emit({ type: 'mission' });
        }
        if (near.kind !== 'folk' && near.kind !== 'tell') return;
        const who = near.id as FolkId;
        partner = who;
        faceTo(walk.you, folks[who]);
        const next = turnOf(game);
        if (next?.whom !== who) return say([last]);
        asker.open(next.id, next.id === 'mirror-1');
        leaves = 0;
        notes.hide();
        emit({ type: 'asked', id: next.id });
        emit({ type: 'hud' });
    }
    function openChoice() {
        choosing = true;
        emit({ type: 'hud' });
    }
    const walk = createWalker<Near>(map, emit, {
        at: map.place.spawn,
        solids: () =>
            (Object.entries(folks) as [FolkId, Folk][])
                .filter(
                    ([id]) =>
                        !ways[id] && !(id === 'linh' && game.part === 'carry'),
                )
                .map(([, each]) => bodyOf(each)),
        targets,
        act,
    });
    /** Between the two who carry it. */
    const tankAt = (): Spin => handsOf(walk.you, 0.62, 0.4);

    /** Word for word, also when it is nonsense. */
    function obey(says: string) {
        prank = { says, left: 3.4 };
        const { binh, minh, sau } = folks;
        switch (says) {
            case 'Give Minh to the mirror.':
                ways.minh = {
                    to: { x: binh.x + 0.95, z: binh.z + 0.25 },
                    speed: 3.2,
                };
                break;
            case 'Pass them to him.':
                flights.send(
                    'eggs',
                    () => handsOf(binh),
                    () => handsOf(minh),
                    {
                        then: () =>
                            flights.send(
                                'eggs',
                                () => handsOf(minh),
                                () => ({ ...STRAW, y: STRAW.y + 0.3 }),
                                {
                                    high: 0.5,
                                    long: 0.6,
                                    then: () =>
                                        emit({
                                            type: 'effect',
                                            name: 'slip',
                                            at: minh,
                                        }),
                                },
                            ),
                    },
                );
                break;
            case 'Pass it to her.':
                flights.send(
                    'egg',
                    () => handsOf(binh),
                    () => handsOf(sau),
                    { high: 1.2, long: 1.2 },
                );
                break;
            case 'Show her to the label.':
                ways.sau = {
                    to: { x: CRATE.x + 0.8, z: CRATE.z - 0.75 },
                    speed: 3.4,
                };
        }
    }
    function unprank() {
        prank = undefined;
        for (const id of ['minh', 'sau'] as const)
            if (away(folks[id], home(id)) > 0.1)
                ways[id] = { to: home(id), speed: 3.2 };
    }
    /** The order is right: things fly. */
    function carryOut(id: TurnId) {
        const { binh, minh, sau, linh } = folks;
        switch (id) {
            case 'mirror-1':
                return flights.send(
                    'mirror',
                    () => handsOf(binh),
                    () => handsOf(minh),
                    { spin: 1 },
                );
            case 'mirror-2':
                return flights.send(
                    'mirror',
                    () => handsOf(minh),
                    () => handsOf(linh),
                    { high: 1.5, long: 1.4, spin: 1 },
                );
            case 'eggs':
                return flights.send(
                    'eggs',
                    () => handsOf(binh),
                    () => handsOf(sau),
                    { high: 1.2, long: 1.2 },
                );
            case 'ball':
                return flights.send(
                    'ball',
                    () => handsOf(minh),
                    () => ({ ...PLAY, y: PLAY.y + 0.12 }),
                    { high: 1, spin: 2 },
                );
        }
    }
    function answer(pieces: readonly string[]) {
        const own = asker.now!;
        const result = asker.say(pieces);
        const { right, line, because } = result;
        emit({ type: 'answered', id: own.id, right });
        const isNear = own.near?.some(({ says }) => says === result.said);
        notes.show({
            kind: right ? 'right' : isNear ? 'near' : 'wrong',
            quote: result.said,
            text: because,
        });
        if (prank) unprank();
        say([line]);
        if (right) {
            game.done.push(own.id);
            asker.close();
            carryOut(own.id);
            hunger = CAT_WAIT;
            if (own.id === 'tank') fetchTank();
            else prepare();
            emit({ type: 'mission' });
        } else if (isNoMistake(line)) {
            // A rare way to say it is no mistake.
            game.missed[own.id] = (game.missed[own.id] ?? 1) - 1;
        } else {
            obey(result.said);
            if (isHunting(game) && asker.timed) creep();
        }
        emit({ type: 'hud' });
        return {
            ...result,
            help: result.help && !isNoMistake(line),
            page: own.page,
        };
    }
    function choose(id: AnswerId) {
        const own = answers.find((each) => each.id === id)!;
        const right = !own.reply;
        emit({ type: 'chosen', right });
        notes.show({
            kind: right ? 'right' : 'near',
            quote: own.text.en,
            text: own.because,
        });
        if (own.reply) return say([own.reply]);
        choosing = false;
        game.part = 'end';
        cue.play(
            said.feed,
            said.five,
            said.reads,
            () => {
                notes.hide();
                camera = 'kiki';
                emit({ type: 'kiki' });
            },
            1.4,
            said.numbers,
            said.same,
            1,
            () => {
                game.part = 'done';
                emit({ type: 'mission' });
            },
        );
        emit({ type: 'mission' });
        emit({ type: 'hud' });
    }

    /** One step nearer to the fish. */
    function creep() {
        hunger = CAT_WAIT;
        game.cat = Math.min(CAT_STEPS, game.cat + 1);
        emit({ type: 'effect', name: 'rustle', at: catAt(game.cat) });
        if (!isThere(game)) return;
        paw = 0;
        asker.close();
        emit({ type: 'paw' });
        emit({ type: 'hud' });
    }
    function splash(time: number) {
        paw! += time;
        if (paw! < 3.6) return;
        paw = undefined;
        // Before the ball is there, the cat comes back quickly.
        game.cat = 0;
        notes.show({
            kind: 'note',
            head: { en: 'The fish are fine', vi: 'Cá không sao' },
            text: {
                en: 'One jumped into the bucket, and Linh put it back. The cat ran away, but it will come again.',
                vi: 'một con nhảy vào xô, Linh thả lại rồi. Mèo chạy về cuối tường, nhưng nó sẽ quay lại. Nói tiếp câu đang dở nhé.',
            },
        });
        emit({ type: 'mission' });
        emit({ type: 'hud' });
    }

    function carry(time: number, before: Spot) {
        const { you } = walk;
        const speed = away(you, before) / Math.max(time, 1e-3);
        waves += (wavesAt(speed) - waves) * ease(3.5, time);
        const was = game.level;
        game.level = spill(game.level, waves, time);
        if (game.level < was && !warned) {
            warned = true;
            say([said.slowly]);
            emit({ type: 'effect', name: 'slosh', at: you });
        }
        if (was >= LOW && game.level < LOW) {
            warned = false;
            emit({ type: 'splash', at: you });
            emit({ type: 'hud' });
        }
        // Linh goes backwards in front of you
        const ahead = handsOf(you, 1.25, 0);
        const { linh } = folks;
        const k = ease(7, time);
        const step = Math.hypot(ahead.x - linh.x, ahead.z - linh.z) * k;
        linh.x += (ahead.x - linh.x) * k;
        linh.z += (ahead.z - linh.z) * k;
        linh.y = heightAt(linh);
        linh.face = angle(linh, you);
        linh.stride += step * 6;
        linh.pace = Math.min(1, speed / 1.5);
        // The cat comes after you. When you stop for water it waits, too.
        hunter.rest -= time;
        if (hunter.rest > 0 || game.level < LOW) return;
        const far = away(hunter, you);
        const go = Math.min(far, 1.15 * time);
        hunter.stride += go;
        hunter.x += ((you.x - hunter.x) / far) * go;
        hunter.z += ((you.z - hunter.z) / far) * go;
        hunter.y =
            you.y +
            (hunter.x < 19.5 ? people.sau.y - you.y : 0) * Number(you.x > 19.5);
        if (far > 0.75) return;
        game.level = Math.max(0.2, game.level - 0.2);
        hunter.rest = 7;
        emit({ type: 'caught' });
        notes.show({
            kind: 'note',
            head: { en: 'Muc puts a paw in', vi: 'Mực thò chân vào bể' },
            text: {
                en: 'Some water is gone. Keep walking.',
                vi: 'nước bắn ra một ít. Cứ đi đều, đừng đứng lại lâu.',
            },
        });
        emit({ type: 'hud' });
    }

    const isHeld = (id: FolkId) => {
        const next = turnOf(game)?.id;
        if (game.part !== 'line') return false;
        switch (id) {
            case 'binh':
                return (
                    next === 'mirror-1' ||
                    (next === 'eggs' && !flights.busy) ||
                    next === 'label' ||
                    (next === 'tank' && cue.busy)
                );
            case 'minh':
                return next === 'mirror-2' || next === 'ball';
            case 'sau':
                return next === 'tank' && !flights.busy;
            default:
                return false;
        }
    };
    /** Where each thing is now. */
    function itemAt(id: ItemId): Spin | undefined {
        const flying = flights.of(id);
        if (flying) return flying;
        const { binh, minh, sau, linh } = folks;
        switch (id) {
            case 'mirror':
                if (!has('mirror-1')) return handsOf(binh);
                if (!has('mirror-2')) return handsOf(minh);
                return turnOf(game)?.id === 'eggs' && cue.busy
                    ? handsOf(linh)
                    : MIRROR_HOME;
            case 'eggs':
                if (prank?.says === 'Pass them to him.')
                    return { ...STRAW, y: STRAW.y + 0.3 };
                if (!has('eggs'))
                    return has('mirror-2')
                        ? handsOf(binh)
                        : { x: 12, z: 2.6, y: binh.y + 0.42 };
                if (turnOf(game)?.id === 'ball' && cue.busy)
                    return handsOf(eggsUp ? linh : sau);
                return EGGS_HOME;
            case 'egg':
                return prank?.says === 'Pass it to her.'
                    ? handsOf(sau)
                    : undefined;
            case 'ball':
                if (has('ball')) {
                    const roll = Math.sin(walk.clock * 2.2) * 0.25;
                    return {
                        ...PLAY,
                        x: PLAY.x + roll,
                        y: PLAY.y + 0.12,
                        tilt: roll * 8,
                    };
                }
                return turnOf(game)?.id === 'ball' && !cue.busy
                    ? handsOf(minh)
                    : undefined;
            case 'tank':
                if (game.part === 'carry') return tankAt();
                if (game.part !== 'line') return TABLE;
                if (has('tank')) return handsOf(sau, 0.5, 0.42);
                if (has('label'))
                    return handsOf(tankPassed ? sau : binh, 0.5, 0.42);
                if (has('ball') && !cue.busy) return handsOf(binh, 0.5, 0.42);
                return CRATE;
        }
    }
    let eggsUp = false;
    let tankPassed = false;
    function catNow() {
        const { you } = walk;
        if (game.part === 'carry')
            return {
                ...hunter,
                face: angle(hunter, you),
                act: hunter.rest > 0 ? ('sit' as const) : ('walk' as const),
            };
        if (game.part !== 'line')
            return { ...doorOf(7), face: Math.PI * 0.9, act: 'sit' as const };
        if (prank?.says === 'Throw the cat to the ball.')
            return {
                ...handsOf(folks.minh, 0.34, 0.5),
                face: 0.3,
                act: 'sit' as const,
            };
        if (has('ball'))
            return {
                x: PLAY.x + 0.55,
                y: PLAY.y,
                z: PLAY.z - 0.1,
                face: -1.4 + Math.sin(walk.clock * 2) * 0.3,
                act: 'sit' as const,
            };
        const shown = creepAt;
        const moves = Math.abs(shown - game.cat) > 0.03;
        if (paw !== undefined && paw < 2)
            return {
                ...catAt(CAT_STEPS),
                x: CRATE.x + 0.35,
                face: Math.PI,
                act: 'lick' as const,
            };
        return {
            ...catAt(shown),
            face: moves
                ? shown < game.cat
                    ? -Math.PI / 2
                    : Math.PI / 2
                : -0.9,
            act: moves ? ('walk' as const) : ('sit' as const),
            stride: shown,
        };
    }
    let creepAt = game.cat;

    if (game.part === 'line') {
        // After a reload everything stands where the last order left it.
        eggsUp = has('ball');
        tankPassed = has('tank');
        if (has('tank')) game.part = 'carry';
        else prepare();
    }
    if (game.part === 'carry') {
        walk.put({ x: 19, z: 1.4 }, Math.PI / 2);
        folks.linh.x = 20.2;
        cue.play(0.5, startCarry);
    }
    if (game.part === 'whose' || game.part === 'end' || game.part === 'done') {
        walk.put(AT_TABLE, Math.PI);
        Object.assign(folks.linh, {
            x: AT_TABLE.x + 1,
            z: AT_TABLE.z,
            y: AT_TABLE.y,
        });
        for (const id of ['sau', 'minh', 'binh'] as const)
            Object.assign(folks[id], upstairs[id], { y: people.linh.y });
        if (game.part === 'whose') cue.play(0.8, said.whose, openChoice);
        if (game.part === 'end') {
            choosing = true;
            game.part = 'whose';
        }
        if (game.part === 'done') camera = 'kiki';
    }

    const run = {
        walk,
        game,
        folks: folks as WithFolk['folks'],
        asker: asker as unknown as ReturnType<typeof createAsker>,
        notes,
        answer,
        choose,
        itemAt,
        catNow,
        get choosing() {
            return choosing && !cue.busy;
        },
        get waves() {
            return game.part === 'carry' ? Math.sin(walk.clock * 7) * waves : 0;
        },
        get paw() {
            return paw;
        },
        get prank() {
            return prank?.says;
        },
        /** Linh's bucket stands next to you while the tank needs water. */
        get thirsty(): Point | undefined {
            const { x, y, z } = walk.you;
            return game.part === 'carry' && game.level < LOW
                ? { x: x - 0.5, y, z: z + 0.35 }
                : undefined;
        },
        get kiki() {
            return camera === 'kiki';
        },
        KIKI_AT,
        step(keys: Input & { hold?: boolean }, dt: number) {
            const time = Math.min(dt, 0.05);
            game.time += time;
            notes.step(time);
            cue.step(time);
            flights.step(time);
            if (flights.of('eggs') && has('eggs')) eggsUp = true;
            if (flights.of('tank')) tankPassed = true;
            if (asker.now && asker.step(time)) {
                notes.show({
                    kind: 'note',
                    head: { en: 'Time is up', vi: 'Hết giờ' },
                    text: {
                        en: 'No harm done. Take all the time you need now.',
                        vi: 'không sao cả. Giờ cứ ghép thong thả, không tính giờ nữa.',
                    },
                });
                emit({ type: 'hud' });
            }
            if (prank && (prank.left -= time) <= 0) unprank();

            const before = { x: walk.you.x, z: walk.you.z };
            const still = { ...keys, x: 0, z: 0, jump: false, use: false };
            if (asker.now) {
                leaves = keys.x !== 0 || keys.z !== 0 ? leaves + time : 0;
                if (leaves > 0.45) {
                    asker.close();
                    emit({ type: 'hud' });
                }
                walk.step(still, dt);
            } else if (
                paw !== undefined ||
                camera ||
                game.part === 'whose' ||
                game.part === 'end' ||
                (game.part === 'carry' && game.level < LOW)
            )
                walk.step(still, dt);
            else
                walk.step(
                    game.part === 'carry' ? { ...keys, jump: false } : keys,
                    dt,
                    game.part === 'carry' ? 0.7 : 1,
                );
            if (game.part === 'carry') carry(time, before);
            walk.look();

            if (walk.near?.kind === 'water' && keys.hold) {
                scooped += time;
                if (scooped >= SCOOP) {
                    scooped = 0;
                    game.level = FULL;
                    hunter.rest = 3;
                    emit({ type: 'effect', name: 'water', at: walk.you });
                    notes.show({
                        kind: 'note',
                        head: { en: 'Full again', vi: 'Bể đầy lại rồi' },
                        text: {
                            en: 'Slowly this time.',
                            vi: 'đi từ từ thôi, đừng giữ Shift.',
                        },
                    });
                    emit({ type: 'mission' });
                    emit({ type: 'hud' });
                }
            } else scooped = Math.max(0, scooped - time * 2);

            if (paw !== undefined) splash(time);
            else if (isHunting(game) && !cue.busy && !flights.busy && !prank) {
                if (asker.timed) hunger -= time;
                if (hunger <= 0) creep();
            }
            creepAt +=
                Math.sign(game.cat - creepAt) *
                Math.min(
                    Math.abs(game.cat - creepAt),
                    time * (game.cat < creepAt ? 5 : 1.4),
                );

            const { you } = walk;
            for (const [id, own] of Object.entries(folks) as [FolkId, Folk][]) {
                const way = ways[id];
                const carries = game.part === 'carry' && id === 'linh';
                if (way) {
                    if (walkTo(own, way.to, way.speed, time)) delete ways[id];
                } else if (carries) own.act = 'carry';
                else if (game.part === 'whose' && id === 'linh')
                    lookAt(own, you, time);
                else if (away(you, own) < 3.5 || asker.now)
                    lookAt(own, you, time);
                else stand(own, time);
                // The steps between the two terraces
                own.y = heightAt(own);
                if (carries) continue;
                own.act = isHeld(id)
                    ? 'carry'
                    : id === 'sau' && game.part === 'line' && !has('eggs')
                      ? 'stir'
                      : id === 'minh' && turnOf(game)?.id === 'eggs'
                        ? 'shake'
                        : 'stand';
                if (id === 'minh' && own.act === 'shake' && way)
                    own.act = 'stand';
            }
        },
        get goal(): Text {
            if (paw !== undefined) return { en: 'Splash!', vi: 'Tõm!' };
            if (asker.now)
                return {
                    en: 'Say who gets what',
                    vi: 'Nói rõ: đưa cái gì cho ai',
                };
            if (game.part === 'carry')
                return game.level < LOW
                    ? {
                          en: 'The tank is half empty: hold E to fill it',
                          vi: 'Bể vơi mất nửa: giữ E để múc thêm nước',
                      }
                    : within(roomArea(7), walk.you)
                      ? {
                            en: "Put the tank on Linh's table",
                            vi: 'Đặt bể cá lên bàn của Linh',
                        }
                      : {
                            en: 'Carry the tank up to number 7, slowly',
                            vi: 'Khiêng bể cá lên số 7, đi từ từ',
                        };
            if (game.part === 'whose')
                return {
                    en: 'Linh asks whose fish they are',
                    vi: 'Linh hỏi cá của ai: chọn câu đúng sự thật',
                };
            if (game.part !== 'line')
                return {
                    en: 'Who read the addresses?',
                    vi: 'Ai đã đọc địa chỉ?',
                };
            const next = turnOf(game);
            if (!next)
                return {
                    en: 'Linh is coming down to help',
                    vi: 'Linh đang xuống đỡ bể cùng Bu',
                };
            const n = turns.indexOf(next) + 1;
            if (cue.busy)
                return {
                    en: `Listen · ${n}/6`,
                    vi: `Nghe xem ai rảnh, ai cần gì · ${n}/6`,
                };
            return {
                en: `${first(next.item.en)}: tell ${names[next.whom].en} · ${n}/6`,
                vi: `${first(next.item.vi)}: bảo ${names[next.whom].vi} · ${n}/6`,
            };
        },
        get quest(): Text {
            if (game.part !== 'line')
                return {
                    en: 'Everything of Linh is going home',
                    vi: 'Đồ của Linh sắp về đủ',
                };
            if (isHunting(game))
                return {
                    en: 'Muc is creeping to the fish on the wall',
                    vi: 'Mèo Mực đang bò trên tường tới bể cá',
                };
            return {
                en: 'We are the truck: pass everything up to number 7',
                vi: 'Cả xóm làm xe tải: chuyền đồ lên số 7',
            };
        },
        get mark(): Point | undefined {
            if (game.part === 'carry') {
                if (game.level < LOW) return undefined;
                if (within(roomArea(7), walk.you))
                    return { ...TABLE, y: TABLE.y + 1 };
                const at = doorOf(7);
                return { ...at, y: at.y + 1.9 };
            }
            if (
                game.part !== 'line' ||
                cue.busy ||
                flights.busy ||
                paw !== undefined ||
                asker.now
            )
                return undefined;
            const { x, y, z } = folks[turnOf(game)!.whom];
            return { x, y: y + 1.8, z };
        },
        get busy() {
            return (
                !!asker.now ||
                paw !== undefined ||
                choosing ||
                game.part === 'whose' ||
                game.part === 'end' ||
                game.part === 'done'
            );
        },
        get done() {
            return game.part === 'done';
        },
        get isNew() {
            return isNew(game);
        },
        get shot() {
            if (camera === 'kiki')
                return {
                    still: {
                        at: {
                            x: KIKI_AT.x + 0.9,
                            y: KIKI_AT.y + 0.25,
                            z: KIKI_AT.z,
                        },
                        from: {
                            x: KIKI_AT.x + 1.9,
                            y: KIKI_AT.y + 0.9,
                            z: KIKI_AT.z + 3.4,
                        },
                    },
                };
            if (paw !== undefined)
                return {
                    still: {
                        at: { x: CRATE.x + 0.5, y: CRATE.y + 0.25, z: CRATE.z },
                        from: {
                            x: CRATE.x - 1.2,
                            y: CRATE.y + 2,
                            z: CRATE.z - 3.4,
                        },
                    },
                };
            if (prank) {
                const at =
                    prank.says === 'Pass it to her.'
                        ? folks.sau
                        : prank.says === 'Give Minh to the mirror.'
                          ? folks.binh
                          : folks[partner ?? 'minh'];
                return { still: between(walk.you, at, 1.15) };
            }
            if (asker.now && partner)
                return { still: between(walk.you, folks[partner]) };
            if (game.part === 'whose' || game.part === 'end')
                return { still: between(walk.you, folks.linh) };
            return undefined;
        },
        tune: 'morning',
        timed: (on: boolean) => asker.time(on),
        nudge: () => (game.part === 'line' && !cue.busy ? last : undefined),
        /** Who is “him”, who is free: look first, and read it afterwards. */
        hidesMeaning: ({ en }: Line) =>
            (en === said.free.en && !has('mirror-1')) ||
            (en === said.wet.en && !has('eggs')),
        save: () => store.save(game),
        probe: (): object => ({
            game,
            asking: asker.now?.id,
            mark: run.mark,
            reason: notes.now?.text.vi,
            goal: run.goal.vi,
            cue: cue.busy,
            choosing,
        }),
    } satisfies Run & Record<string, unknown>;
    return run;
}
export type LineRun = ReturnType<typeof createRun>;

/** How high the ground is between number 5 and number 7. */
function heightAt({ x }: Spot) {
    const t = Math.max(0, Math.min(1, (x - 19.5) / 3.5));
    return people.binh.y + (people.linh.y - people.binh.y) * t;
}
