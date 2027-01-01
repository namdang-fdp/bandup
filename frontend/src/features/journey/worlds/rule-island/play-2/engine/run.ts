/** The second morning, frame by frame: patients, twelve sheep, and a man who whistles in his sleep. */
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Text } from '../../../../data/types';
import type { Run, Target } from '../../../../street/chapter';
import {
    lookAt,
    person,
    stand,
    turnTo,
    walkTo,
} from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { away, within, type Spot } from '../../../../street/logic/spot';
import {
    BACK_DOOR,
    BASKET,
    BOARDS,
    CUPS,
    CURTAIN,
    DESK_BELL,
    GATE,
    HOUSE,
    PARTITION,
    RADIO,
    SHELF,
    shutBack,
    shutFront,
    shutGate,
    TABLE,
} from '../../place/clinic';
import { count, createDesk, type DeskEvent } from '../../place/desk';
import { trot } from '../../place/move';
import { TOWER } from '../../place/spots';
import {
    AT_DOOR,
    BACK_IN,
    BAO,
    BAO_DOOR,
    FLOCK,
    HANH,
    KIEN,
    map,
    MEADOW,
    near as before,
    START,
    YEN,
    YEN_DOOR,
} from '../data/map';
import {
    asks,
    complaints,
    followed,
    notes,
    nudges,
    said,
    sign,
    things,
    ways,
    type AskId,
    type Patient,
    type ThingId,
} from '../data/talk';
import { store, type Game } from '../logic/game';
import { createHerd } from '../logic/herd';
import { deep, noise, sleep } from '../logic/nap';

type Keys = Input & { hold?: boolean };
type Near = Target & {
    kind:
        | 'door'
        | 'patient'
        | 'thing'
        | 'yen'
        | 'boards'
        | 'bao'
        | 'grass'
        | 'gate'
        | 'note';
};
export type CareRun = ReturnType<typeof createRun>;

export const PATIENTS: readonly { who: Patient; ask: AskId }[] = [
    { who: 'hanh', ask: 'rest' },
    { who: 'bao', ask: 'late' },
    { who: 'yen', ask: 'warm' },
];
/** Where you stand for each thing. */
export const PLACES: Record<ThingId, Spot> = {
    ankle: SHELF[0],
    sling: SHELF[1],
    plaster: SHELF[2],
    radio: RADIO,
    curtain: CURTAIN,
    door: { x: BACK_DOOR.x, z: BACK_DOOR.z + 0.9 },
    ice: CUPS[0],
    cream: CUPS[1],
    tea: CUPS[2],
};
/** All but the one that Ms. Yen brings herself. */
const LED = FLOCK.length - 1;
/** Seconds you stand still where Hanh tells you to. */
const WAITS = 3;
/** Seconds until three of them find the open gate. */
const OPEN = 14;
/** From the window you see the tower. */
const VIEW = {
    from: { x: 37, y: 3.2, z: -8 },
    at: { x: TOWER.x - 1, y: 7.6, z: TOWER.z - 7 },
};

export function createRun(start: Game, emit: (event: DeskEvent) => void) {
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

    let nap = deep();
    /** Seconds since his whistle blew. */
    let blown = 99;
    let snores = 2;
    let runs = 0;
    /** Seconds until the boards may squeak again, and until a sheep may ring the bell again. */
    let squeaks = 0;
    let rings = 0;
    let rang = 99;
    let doorOpen = game.stage !== 'door';
    let telling = false;
    /** You carry this one to somebody. */
    let holds: ThingId | 'blanket' | 'grass' | undefined;
    /** You have listened to them in this visit. */
    const listened = new Set<Patient>();
    let gateShut = game.stage === 'note' || game.stage === 'done';
    /** What Hanh has told you on the way: not yet, now, and done. */
    let tells: 'none' | 'desk' | 'past' | 'wait' | 'free' | 'gate' = 'none';
    let bumped = false;
    let stood = 0;
    let moved = false;
    let gone = 0;
    let cameBack = false;
    let view = false;
    /** The paper lies in front of you. */
    let paper = false;

    const kien = person(KIEN);
    const hanh = person(HANH);
    const bao = person(
        game.stage === 'herd' || game.stage === 'note' || game.stage === 'done'
            ? { ...BAO_DOOR, face: 0.5 }
            : BAO,
    );
    const yen = person(
        game.stage === 'door'
            ? { ...YEN_DOOR, face: 0.3 }
            : { ...YEN, face: 0.3 },
    );
    hanh.y = 0.16;
    if (game.stage !== 'herd' && game.stage !== 'note' && game.stage !== 'done')
        bao.y = 0.16;
    kien.y = 0.56;

    const herd = createHerd(FLOCK);
    const now = () => PATIENTS.find(({ ask }) => !game.solved.includes(ask));
    const backOpen = () => ['herd', 'note', 'done'].includes(game.stage);

    function begins(): Spot {
        const { stage } = game;
        if (stage === 'door') return START;
        if (stage === 'care') {
            const who = now()?.who;
            return who === 'hanh'
                ? { x: 23.6, z: -6 }
                : who === 'bao'
                  ? { x: 21.6, z: -12.4 }
                  : { x: 25.6, z: -8 };
        }
        if (stage === 'blanket')
            return game.solved.includes('blanket')
                ? { x: 22.6, z: -12 }
                : { x: 26.4, z: -7.6 };
        if (stage === 'back') return { x: 22.4, z: -12.4 };
        if (stage === 'herd') return { x: 25.4, z: -6.4 };
        return { x: 29.6, z: -6.8 };
    }
    const solids = (): Box[] => [
        ...(doorOpen ? [] : [shutFront]),
        ...(backOpen() ? [] : [shutBack]),
        ...(gateShut || !backOpen() ? [shutGate] : []),
    ];
    const walk = createWalker<Near>(map, emit, {
        at: begins(),
        solids,
        targets,
        act,
    });
    const { you } = walk;
    you.face = Math.PI;

    function* targets(): Generator<Near> {
        if (telling || desk.asking || desk.choosing) return;
        const { stage, solved, given } = game;
        const talk = { word: 'talk', tells: true, over: 0.35 } as const;
        if (stage === 'door')
            yield {
                kind: 'door',
                ...AT_DOOR,
                y: 1.5,
                tells: true,
                word: { en: 'Read the sign', vi: 'Đọc biển' },
            };
        const patient = stage === 'care' ? now() : undefined;
        if (patient) {
            const { who } = patient;
            const at =
                who === 'hanh'
                    ? before(HANH)
                    : who === 'bao'
                      ? before(BAO)
                      : yen;
            const given_ = given.includes(who);
            if (!listened.has(who) || given_ || holds)
                yield {
                    kind: 'patient',
                    id: who,
                    x: at.x,
                    z: at.z,
                    y: 1.25,
                    ...talk,
                };
            if (listened.has(who) && !given_ && !holds)
                for (const { id, text } of things[who])
                    yield {
                        kind: 'thing',
                        id,
                        ...PLACES[id],
                        y: 1.15,
                        tells: true,
                        word: text,
                    };
        }
        if (stage === 'blanket' && !solved.includes('blanket'))
            yield { kind: 'yen', x: yen.x, z: yen.z, y: 1.3, ...talk };
        if (stage === 'blanket' && solved.includes('blanket'))
            yield {
                kind: 'boards',
                x: (BOARDS[0] + BOARDS[1]) / 2 - 1.5,
                z: -12.2,
                y: 0.5,
                tells: true,
                word: { en: 'Cover the boards', vi: 'Phủ chăn lên ván' },
            };
        if (stage === 'back')
            yield { kind: 'bao', x: BAO.x, z: BAO.z + 0.75, y: 1.25, ...talk };
        if (stage === 'herd') {
            if (!holds)
                yield {
                    kind: 'grass',
                    x: BASKET.x,
                    z: BASKET.z + 0.1,
                    y: 0.7,
                    tells: true,
                    word: { en: 'Take some grass', vi: 'Cầm nắm cỏ' },
                };
            if (tells === 'gate')
                yield {
                    kind: 'gate',
                    x: GATE.x,
                    z: GATE.z,
                    y: 1,
                    tells: true,
                    word: { en: 'Close the gate', vi: 'Đóng cổng' },
                };
        }
        if (stage === 'note')
            yield {
                kind: 'note',
                x: TABLE[0] + 0.5,
                z: TABLE[3] + 0.5,
                y: 1,
                tells: true,
                word: { en: 'Read the paper', vi: 'Đọc tờ giấy' },
            };
    }

    function act(target: Near) {
        switch (target.kind) {
            case 'door':
                desk.choose(sign, comeIn);
                break;
            case 'patient':
                treat(target.id as Patient);
                break;
            case 'thing':
                take(target.id as ThingId);
                break;
            case 'yen':
                ask('blanket');
                break;
            case 'boards':
                holds = undefined;
                effect('rustle', you);
                change({ covered: true, stage: 'back' });
                desk.why('right', {
                    en: 'The blanket lies on the boards. Now they are silent.',
                    vi: 'Chăn phủ lên rồi, ván hết kêu. Cả đàn cừu đi qua cũng không sao.',
                });
                break;
            case 'bao':
                ask('open');
                break;
            case 'grass':
                holds = 'grass';
                effect('rustle', you);
                break;
            case 'gate':
                shut();
                break;
            case 'note':
                read();
                break;
        }
    }

    function comeIn() {
        telling = true;
        desk.play(
            1.8,
            [said.enter],
            () => {
                doorOpen = true;
                effect('door', you);
            },
            [said.welcome],
            () => {
                telling = false;
                change({ stage: 'care' });
                effect('baa', you);
            },
        );
    }
    /** You stand before somebody who is ill: listen, give, or say what is good for them. */
    function treat(who: Patient) {
        const right = things[who].find((each) => each.right)!;
        if (game.given.includes(who))
            return ask(PATIENTS.find((each) => each.who === who)!.ask);
        if (!listened.has(who)) {
            const tell = () => {
                listened.add(who);
                desk.hear(complaints[who]);
            };
            if (who === 'bao') desk.play([said.three], tell);
            else tell();
            return;
        }
        if (holds !== right.id) return;
        holds = undefined;
        effect('rustle', you);
        helped(who);
    }
    function helped(who: Patient) {
        const right = things[who].find((each) => each.right)!;
        desk.reveal(who);
        desk.why('right', right.why);
        change({ given: [...game.given, who] });
        desk.play(2.6, () =>
            ask(PATIENTS.find((each) => each.who === who)!.ask),
        );
    }
    function take(id: ThingId) {
        const who = now()!.who;
        const thing = things[who].find((each) => each.id === id)!;
        emit({ type: 'answer', right: !!thing.right });
        if (!thing.right) {
            game = { ...game, missed: count(game.missed, `thing ${who}`) };
            // After two wrong ones it is written down.
            if (game.missed[`thing ${who}`] > 1) desk.reveal(who);
            save();
            desk.why('wrong', thing.why);
            if (id === 'radio') effect('radio', you);
            return;
        }
        if (id === 'curtain') {
            effect('rustle', you);
            helped('bao');
        } else {
            holds = id;
            desk.why('right', {
                en: 'Yes, this one. Take it along.',
                vi: 'Đúng thứ cần rồi. Mang tới cho người bệnh nhé.',
            });
        }
    }

    function ask(id: AskId) {
        desk.ask(asks[id], ({ right, text }) => {
            if (!right) {
                // She jumps up, and the boards under her do the rest.
                if (id === 'rest' && text.includes("shouldn't"))
                    effect('drop', you);
                return;
            }
            change({ solved: [...game.solved, id] });
            if (id === 'rest' || id === 'late' || id === 'warm') {
                desk.hush();
                if (!now())
                    desk.play('said', () => change({ stage: 'blanket' }));
            }
            if (id === 'blanket') holds = 'blanket';
            if (id === 'open')
                desk.play('said', () => {
                    change({ stage: 'herd', out: 0 });
                    effect('door', BACK_DOOR);
                });
        });
    }

    /** Something was loud. Three times, and he blows his whistle without waking up. */
    function loud(why?: Text) {
        if (blown < 4 || !doorOpen) return;
        const next = noise(nap);
        nap = next.nap;
        if (why) desk.why('wrong', why);
        if (!next.blows) return;
        blown = 0;
        change({ missed: count(game.missed, 'whistle') });
        effect('whistle', kien);
        desk.say([said.me]);
        herd.scatter(FLOCK);
        if (tells !== 'gate') tells = 'none';
    }

    function listen(keys: Keys, dt: number) {
        nap = sleep(nap, dt);
        blown += dt;
        rang += dt;
        squeaks -= dt;
        rings -= dt;
        snores -= dt;
        const inside = within(HOUSE, you);
        if (snores <= 0) {
            snores = 3.4;
            if (!nap.stir && inside) effect('snore', kien);
        }
        if (!inside) return;
        runs = keys.run && you.speed > 3 ? runs + dt : Math.max(0, runs - dt);
        if (runs > 0.7) {
            runs = 0;
            effect('squeak', you);
            loud(notes.loud);
        }
        if (
            !game.covered &&
            squeaks <= 0 &&
            within(BOARDS, you) &&
            you.speed > 0.6
        ) {
            squeaks = 5;
            effect('squeak', you);
            loud(notes.boards);
        }
    }

    const outNow = () =>
        herd.list.filter(({ state }) => state === 'out').length;
    /** Hanh's three whispers, and what comes of them. */
    function lead(dt: number) {
        const { joined, lost } = herd.step(
            you,
            holds === 'grass',
            dt,
            you.z < BACK_DOOR.z + 1,
        );
        herd.graze(dt);
        if (joined) effect('baa', you);
        if (lost) desk.why('hint', notes.lost);
        const line = herd.line;
        if (tells === 'none' && line.length >= 3 && you.z > PARTITION.z) {
            tells = 'desk';
            bumped = false;
            desk.hear(ways.desk);
        }
        if (rings <= 0 && line.some((one) => away(one, DESK_BELL) < 0.95)) {
            rings = 4;
            rang = 0;
            bumped = true;
            effect('bell', DESK_BELL);
            loud(followed.desk.wrong);
        }
        const inWard = you.z < PARTITION.z - 0.4 && you.z > HOUSE[2];
        if (tells === 'desk' && inWard && line.length) {
            tells = 'past';
            if (!bumped) {
                desk.reveal('desk');
                desk.why('right', followed.desk.right);
            }
        }
        if (tells === 'past' && inWard && you.x > 20.6) {
            tells = 'wait';
            stood = 0;
            moved = false;
            desk.hear(ways.wait);
        }
        if (tells === 'wait') {
            // First you may hear it to the end.
            if (you.speed < 0.3) stood += dt;
            else if (!desk.talking && stood > 0.5 && !moved) {
                moved = true;
                stood = 0;
                effect('snore', kien);
                loud(followed.wait.wrong);
            } else if (!desk.talking) stood = 0;
            if (stood > WAITS || you.x > BOARDS[1] + 1.6) {
                tells = 'free';
                if (stood > WAITS) {
                    desk.reveal('wait');
                    desk.why('right', followed.wait.right);
                } else desk.why('hint', followed.wait.wrong);
            }
        }
        for (const one of [...line])
            if (one.z < GATE.z - 0.6) {
                herd.free(one, MEADOW[one.id]);
                change({ out: outNow() });
            }
        const last = herd.list[LED];
        if (
            tells !== 'gate' &&
            herd.list.slice(0, LED).every(({ state }) => state === 'out')
        ) {
            tells = 'gate';
            gone = 0;
            desk.hear(ways.gate);
        }
        if (tells !== 'gate') return;
        // Ms. Yen brings the last one to the door.
        if (last.state === 'last') {
            if (trot(last, { x: GATE.x, z: GATE.z - 1 }, 2.6, dt)) {
                herd.free(last, MEADOW[LED]);
                change({ out: outNow() });
            }
        }
        gone += dt;
        if (gone > OPEN && !cameBack) {
            cameBack = true;
            tells = 'free';
            for (const [i, one] of herd.list.slice(0, BACK_IN.length).entries())
                Object.assign(one, {
                    state: 'loose',
                    home: BACK_IN[i],
                    sulks: 3,
                    x: GATE.x,
                    z: GATE.z + 0.4 + i * 0.6,
                });
            effect('baa', GATE);
            change({
                out: outNow(),
                missed: count(game.missed, 'gate'),
            });
            desk.why('wrong', followed.gate.wrong);
        }
    }
    function shut() {
        const inHouse = herd.list.some(
            ({ state }) => state === 'loose' || state === 'follows',
        );
        if (inHouse) return;
        gateShut = true;
        holds = undefined;
        // Bu shuts it from the side of the house.
        if (you.z < GATE.z + 0.4)
            walk.put({ x: GATE.x, z: GATE.z + 0.6 }, Math.PI);
        const last = herd.list[LED];
        if (last.state === 'last') {
            Object.assign(last, { x: GATE.x, z: GATE.z - 1 });
            herd.free(last, MEADOW[LED]);
        }
        change({ out: FLOCK.length });
        effect('clack', GATE);
        desk.reveal('gate');
        desk.why('right', followed.gate.right);
        telling = true;
        desk.play(2, [said.asleep], () => {
            telling = false;
            desk.hush();
            change({ stage: 'note' });
        });
    }

    function read() {
        telling = true;
        paper = true;
        effect('rustle', you);
        desk.play(
            [said.note],
            [said.read],
            [said.sleep],
            [said.tower],
            () => {
                paper = false;
                view = true;
                effect('storm', you);
            },
            3.4,
            () => {
                change({ stage: 'done' });
                emit({ type: 'over' });
            },
        );
    }

    /* The page was loaded again: everybody where they belong */
    if (backOpen()) {
        const all = game.stage === 'herd' ? game.out : FLOCK.length;
        for (const one of herd.list.slice(0, all)) {
            herd.free(one, MEADOW[one.id]);
            Object.assign(one, MEADOW[one.id]);
        }
    }
    if (game.stage === 'blanket' && game.solved.includes('blanket'))
        holds = 'blanket';
    if (game.stage === 'done') view = true;
    for (const who of game.given) desk.reveal(who);

    const front = { x: 0, z: 0 };
    function people(dt: number) {
        const { stage } = game;
        turnTo(hanh, 0, 5, dt);
        if (backOpen()) {
            // Up, and quietly to the door
            bao.y = Math.max(0, bao.y - dt);
            if (away(bao, BAO_DOOR) > 0.1)
                walkTo(
                    bao,
                    bao.z > -13.4 || bao.x > 25.4
                        ? BAO_DOOR
                        : { x: bao.x + 2, z: -13.2 },
                    1.9,
                    dt,
                );
            else turnTo(bao, 0.5, 6, dt);
        }
        if (stage === 'door') {
            lookAt(yen, you, dt);
            return;
        }
        if (stage === 'herd' && tells === 'gate') {
            // Along with the last one
            const to =
                you.z < BACK_DOOR.z
                    ? { x: BACK_DOOR.x - 0.4, z: BACK_DOOR.z + 1.1 }
                    : yen;
            if (away(yen, to) > 0.1) walkTo(yen, to, 2.4, dt);
            else stand(yen, dt);
        } else if (away(yen, YEN) > 0.1) walkTo(yen, YEN, 1.7, dt);
        else lookAt(yen, you, dt);
    }

    const goals = {
        door: {
            en: 'Go into the clinic. First read the sign at the door',
            vi: 'Vào phòng khám xem sao. Đọc biển ở cửa trước đã',
        },
        blanket: {
            en: 'The sheep must pass the squeaking boards. Ask Ms. Yen for the blanket',
            vi: 'Cừu sẽ phải qua mấy tấm ván kêu. Xin cô Yến cái chăn để phủ',
        },
        cover: {
            en: 'Lay the blanket over the squeaking boards by the beds',
            vi: 'Phủ chăn lên mấy tấm ván kêu, cạnh dãy giường',
        },
        back: {
            en: 'The sheep must go out into the garden. Ask Bao to open the back door',
            vi: 'Phải cho cừu ra vườn. Nhờ Bảo mở cửa sau',
        },
        grass: {
            en: 'Sheep follow grass. Take some from the basket',
            vi: 'Cừu mê cỏ. Ra giỏ cầm một nắm',
        },
        note: {
            en: 'Something is written on the paper next to the microphone. Read it',
            vi: 'Cạnh cái micro có tờ giấy của cô Yến. Ra đọc xem',
        },
    } satisfies Record<string, Text>;
    const names: Record<Patient, Text> = {
        hanh: { en: 'Hanh', vi: 'Hạnh' },
        bao: { en: 'Bao', vi: 'Bảo' },
        yen: { en: 'Ms. Yen', vi: 'cô Yến' },
    };
    const problems: Record<Patient, Text> = {
        hanh: { en: 'Where does it hurt?', vi: 'Hạnh đau ở đâu?' },
        bao: { en: 'What bothers Bao?', vi: 'Cái gì làm Bảo khó chịu?' },
        yen: { en: 'Where does it hurt?', vi: 'Cô Yến đau ở đâu?' },
    };

    return {
        walk,
        you,
        desk,
        kien,
        hanh,
        bao,
        yen,
        herd,
        get game() {
            return game;
        },
        get stir() {
            return nap.stir;
        },
        get blown() {
            return blown;
        },
        get rang() {
            return rang;
        },
        get doorOpen() {
            return doorOpen;
        },
        get backOpen() {
            return backOpen();
        },
        get gateShut() {
            return gateShut || !backOpen();
        },
        get holds() {
            return holds;
        },
        get paper() {
            return paper;
        },
        get view() {
            return view;
        },
        /** Everybody lies down again when it is dark enough. */
        get curtain() {
            return game.given.includes('bao');
        },
        /** What lies ready for the patient you are with. */
        get offers(): readonly ThingId[] {
            const patient = game.stage === 'care' ? now()?.who : undefined;
            return patient &&
                listened.has(patient) &&
                !game.given.includes(patient) &&
                !holds
                ? things[patient].map(({ id }) => id)
                : [];
        },

        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            if (game.stage !== 'done')
                game = { ...game, time: game.time + time };
            desk.step(time);
            const still =
                !!desk.asking ||
                !!desk.choosing ||
                telling ||
                game.stage === 'done';
            const given = still
                ? { ...keys, x: 0, z: 0, jump: false, run: false, use: false }
                : keys;
            walk.step(
                given,
                time,
                holds === 'grass' && herd.line.length ? 0.86 : 1,
            );
            if (!still) listen(keys, time);
            else blown += time;
            if (game.stage === 'herd') lead(time);
            else {
                herd.step(you, false, time);
                herd.graze(time);
            }
            people(time);
            walk.look();
        },

        // What the street reads
        get quest(): Text {
            return {
                en: 'Why should everybody get enough sheep?',
                vi: 'Sao ai cũng phải có đủ cừu?',
            };
        },
        get goal(): Text | undefined {
            const { stage, solved, given, out } = game;
            if (stage === 'done' || telling) return;
            if (stage === 'care') {
                const patient = now();
                if (!patient) return;
                const { who } = patient;
                const n = `${PATIENTS.findIndex((each) => each.who === who)}/3`;
                const name = names[who];
                if (given.includes(who))
                    return {
                        en: `Tell ${name.en} what is good · ${n}`,
                        vi: `Khuyên ${name.vi} một câu · ${n}`,
                    };
                if (holds)
                    return {
                        en: `Bring it to ${name.en} · ${n}`,
                        vi: `Mang tới cho ${name.vi} · ${n}`,
                    };
                return listened.has(who)
                    ? {
                          en: `${problems[who].en} ${who === 'bao' ? 'Do something about it' : 'Get the right thing'} · ${n}`,
                          vi: `${problems[who].vi} ${who === 'bao' ? 'Làm gì cho bạn ấy đỡ?' : 'Lấy đúng đồ tới'} · ${n}`,
                      }
                    : {
                          en: `Listen to what ${name.en} says · ${n}`,
                          vi: `Tới nghe ${name.vi} kể bệnh · ${n}`,
                      };
            }
            if (stage === 'blanket')
                return solved.includes('blanket') ? goals.cover : goals.blanket;
            if (stage === 'herd')
                return holds || tells === 'gate'
                    ? {
                          en: `Lead the sheep into the garden, slowly and quietly · ${out}/12`,
                          vi: `Dắt cừu ra vườn, thật chậm và thật khẽ · ${out}/12`,
                      }
                    : goals.grass;
            return goals[stage];
        },
        get mark() {
            const { stage, solved, given } = game;
            if (telling || desk.asking || desk.choosing || stage === 'done')
                return;
            if (stage === 'door') return { ...AT_DOOR, y: 1.5 };
            if (stage === 'care') {
                const who = now()?.who;
                if (!who) return;
                const at = { hanh, bao, yen }[who];
                if (!listened.has(who) || given.includes(who) || holds)
                    return { x: at.x, y: 1.7, z: at.z };
                // Where the things are. Which one it is, they have told you.
                if (who === 'bao') return;
                return who === 'hanh'
                    ? { ...SHELF[1], y: 2.2 }
                    : { ...CUPS[1], y: 2.1 };
            }
            if (stage === 'blanket')
                return solved.includes('blanket')
                    ? { x: (BOARDS[0] + BOARDS[1]) / 2, y: 0.5, z: -12.2 }
                    : { x: yen.x, y: 1.75, z: yen.z };
            if (stage === 'back') return { x: bao.x, y: 1.6, z: bao.z };
            if (stage === 'note')
                return { x: TABLE[0] + 0.6, y: 1.3, z: TABLE[2] + 0.4 };
            if (!holds && tells !== 'gate') return { ...BASKET, y: 1 };
            // Where they have to go is hers to say. Here it is only the door.
            if (tells === 'free') return { x: GATE.x, y: 1.5, z: GATE.z - 1.4 };
        },
        get busy() {
            return !!desk.asking || !!desk.choosing || telling;
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'door' && !game.time;
        },
        get shot(): Run['shot'] {
            if (view) return { still: VIEW };
            if (telling && game.stage === 'note') return { talk: yen };
            if (telling && game.stage === 'door') return { talk: yen };
            if (desk.asking) {
                const id = desk.asking.id as AskId;
                return {
                    talk:
                        id === 'rest'
                            ? hanh
                            : id === 'late' || id === 'open'
                              ? bao
                              : yen,
                };
            }
            return { zoom: game.stage === 'herd' ? 1.18 : 1.04 };
        },
        get pose() {
            if (!holds || holds === 'grass') return {};
            front.x = you.x + 1;
            front.z = you.z + 6;
            return { shows: front };
        },
        get tune() {
            return 'tiptoe';
        },
        talks: (on: boolean) => desk.talks(on),
        nudge: () =>
            game.stage === 'care'
                ? nudges.care
                : game.stage === 'herd'
                  ? nudges.herd
                  : undefined,
        save: () => store.save(game),
        probe: () => ({
            game,
            speed: you.speed,
            holds,
            nap,
            tells,
            stood,
            line: herd.line.length,
            sheep: herd.list.map(({ x, z, state }) => [
                +x.toFixed(1),
                +z.toFixed(1),
                state,
            ]),
            offers: [...listened],
            asking: desk.asking?.id,
            choosing: desk.choosing?.choice.id,
            heard: desk.heard?.id,
            reason: desk.reason?.text.en,
            plays: desk.plays,
            talking: desk.talking,
            telling,
        }),
    };
}
