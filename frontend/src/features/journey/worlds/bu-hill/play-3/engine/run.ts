import type { Input } from '@/features/town/engine/player';
import { ease } from '@/features/town/engine/player';
import type { Line, Text } from '../../../../data/types';
import type {
    Point,
    Run,
    StreetEvent,
    Target,
} from '../../../../street/chapter';
import { lookAt } from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { angle, away, within, type Spot } from '../../../../street/logic/spot';
import { createAsker } from '../../place/ask';
import { createCue } from '../../place/cue';
import { createFlights } from '../../place/fly';
import {
    between,
    bodyOf,
    faceTo,
    folk,
    type Folk,
    type WithFolk,
} from '../../place/folk';
import { createNotes } from '../../place/notes';
import {
    BIN,
    BINH,
    CAB,
    CAB_DOOR,
    CLIMB,
    DOOR,
    ENDS,
    FENCE,
    FOLDERS,
    FOOT,
    HIDES,
    HOOK,
    IN_CAB,
    LADDERS,
    LEAVES,
    map,
    MEET,
    PEEK,
    REST,
    ROOF,
    TABLE,
    TINS,
    TOP,
    WALL,
} from '../data/map';
import {
    answers,
    folders,
    legs,
    noises,
    said,
    type AnswerId,
    type FolderId,
    type NoiseId,
} from '../data/talk';
import {
    after,
    isLeg,
    isNew,
    LUNCH_TIME,
    past,
    STAGES,
    store,
    tick,
    type Saved,
    type Stage,
} from '../logic/game';
import {
    calm,
    hear,
    lure,
    MOST,
    stare,
    TIMES,
    watch,
    type Guard,
} from '../logic/kiki';

export type Event =
    | StreetEvent
    | { type: 'hud' }
    | { type: 'asked' }
    | { type: 'answered'; right: boolean }
    /** It is surer now. */
    | { type: 'spotted' }
    | { type: 'passed' }
    | { type: 'found'; id: FolderId }
    | { type: 'chosen'; right: boolean }
    | { type: 'hook' };
type Near = Target & {
    kind: 'phone' | 'climb' | 'short' | 'door' | 'folder' | 'leave' | 'folk';
    id: string;
};

/** Seconds of holding E for one folder. */
const SEARCH = 1.8;
/** How long the camera shows that it was too much. */
const OUT = 2.8;
const noiseAt: Record<NoiseId, Point> = {
    bin: { ...BIN, y: 0.8 },
    wall: WALL,
    bell: TOP,
};
/** Where Bu waits after a reload, or behind the short way. */
const restOf = (stage: Stage) =>
    stage === 'hole'
        ? undefined
        : stage === 'tanks'
          ? REST.hole
          : stage === 'bin' || stage === 'table'
            ? REST.tanks
            : stage === 'ladders'
              ? REST.table
              : stage === 'wall' || stage === 'door'
                ? REST.ladders
                : undefined;

export function createRun(
    game: Saved,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    const begins = isNew(game);
    const notes = createNotes(() => emit({ type: 'hud' }));
    const say = (lines: readonly Line[]) => emit({ type: 'say', lines });
    const cue = createCue((line) => say([line]));
    const flights = createFlights<'stone'>();
    const asker = createAsker(noises, game.missed);
    const binh: Folk = folk(BINH, 0, 'stand');
    let guard: Guard = calm(random);
    /** What it looks at, unless it is you. */
    let looksAt: Spot | undefined;
    let out: number | undefined;
    let leaves = 0;
    /** The paper on the door is open. */
    let reads = false;
    let searching: FolderId | undefined;
    let searched = 0;
    let choosing = false;
    let hook = false;
    let slammed = false;
    let wasOn: string | undefined;
    /** Seconds since the ladders fell. */
    let fell: number | undefined;
    const kiki = { ...ROOF, face: Math.PI, crest: 0.2, flap: false };

    const inCab = () => game.stage === 'cab' || game.stage === 'leave';
    const legNow = () =>
        isLeg(game.stage)
            ? legs.find(({ id }) => id === game.stage)
            : undefined;
    const noiseNow = (): NoiseId | undefined =>
        game.stage === 'bin' || game.stage === 'wall'
            ? game.stage
            : game.stage === 'leave'
              ? 'bell'
              : undefined;

    const walk = createWalker<Near>(map, emit, {
        at: map.place.spawn,
        solids: () => [
            bodyOf(binh, 0.22),
            ...(fell === undefined
                ? LADDERS.flatMap((at) => [bodyOf({ x: at.x, z: at.z }, 0.2)])
                : []),
        ],
        targets,
        act,
    });
    const { you } = walk;
    /** With its lunch, or a noise: the time to get out. */
    const isBusy = () => guard.phase === 'eat' || guard.phase === 'lured';
    const isOut = () => you.x > FENCE.x;
    const isHidden = () =>
        isOut() ||
        (!inCab() &&
            game.stage !== 'meet' &&
            Object.values(HIDES).some((area) => within(area, you)));
    /** In the cab it only hears you. */
    const isExposed = () => (inCab() ? searching !== undefined : !isHidden());

    function enter(stage: Stage) {
        game.stage = stage;
        emit({ type: 'mission' });
        emit({ type: 'hud' });
        if (stage === 'bin' || stage === 'wall') {
            guard = stare();
            looksAt =
                stage === 'bin'
                    ? { x: TABLE.x + 1.3, z: 5 }
                    : { x: DOOR.x + 0.6, z: 0.6 };
        }
        const leg = legNow();
        if (leg)
            cue.play(
                stage === 'hole' ? 0 : stage === 'ladders' ? 1 : 0.5,
                ...(stage === 'ladders' ? [said.alone, said.book] : []),
                leg.whisper,
            );
    }
    /** One noise, and it knows a little more. */
    function suspects(
        why?: Text,
        head: Text = { en: 'Kiki saw you', vi: 'Kiki thấy Bu rồi' },
    ) {
        game.level += 1;
        emit({ type: 'spotted' });
        emit({ type: 'effect', name: 'squawk', at: kiki });
        notes.show({
            kind: 'note',
            head,
            text: why ?? {
                en: 'Hide behind or under something before the crest goes up.',
                vi: 'mào dựng thêm một cái. Nấp kín trước khi mào vểnh lên, rồi mới đi tiếp.',
            },
        });
        if (game.level < MOST) return;
        out = 0;
        asker.close();
        searching = undefined;
        reads = false;
        say([said.who]);
        emit({ type: 'hud' });
    }
    function sendBack() {
        out = undefined;
        game.level = 0;
        game.outs += 1;
        game.sent = game.stage !== 'hole';
        guard = calm(random);
        walk.put(REST.hole, Math.PI / 2);
        say([said.out]);
        notes.show({
            kind: 'note',
            head: { en: 'Back at the fence', vi: 'Về lại hàng rào' },
            text: game.sent
                ? {
                      en: 'Nothing is lost. You know a short way now.',
                      vi: 'không mất gì cả. Chỗ nào đã qua thì có lối tắt: bấm E ở lỗ hổng để quay lại đó.',
                  }
                : {
                      en: 'Nothing is lost. Try again.',
                      vi: 'không mất gì cả. Nghe Linh rồi thử lại nhé.',
                  },
        });
        emit({ type: 'mission' });
        emit({ type: 'hud' });
    }
    function makeNoise(name: string, at: Spot, why?: Text) {
        emit({ type: 'effect', name, at });
        // A mistake with a price: it looks, but that costs only one feather.
        guard = why
            ? { phase: 'look', left: TIMES.look, seen: true }
            : hear(guard);
        looksAt = undefined;
        if (why) suspects(why, { en: 'That was loud', vi: 'Kêu to quá' });
    }

    function* targets(): Generator<Near> {
        if (
            out !== undefined ||
            (cue.busy &&
                game.stage === 'hole' &&
                !past(game, 'hole') &&
                begins &&
                game.time < 1)
        )
            return;
        const { stage } = game;
        if (isOut()) {
            yield {
                kind: 'folk',
                id: 'binh',
                x: binh.x,
                z: binh.z,
                y: 0,
                over: 1.7,
                tells: true,
                word: { en: 'Talk to Mr. Binh', vi: 'Hỏi lại bác Bình' },
            };
            if (stage === 'hole')
                yield {
                    kind: 'climb',
                    id: 'climb',
                    ...CLIMB,
                    over: 1.2,
                    tells: true,
                    word: {
                        en: 'Climb over the fence',
                        vi: 'Trèo qua hàng rào',
                    },
                };
            if (game.sent)
                yield {
                    kind: 'short',
                    id: 'short',
                    x: FENCE.x + 0.5,
                    z: 6.25,
                    y: 0.5,
                    over: 1,
                    tells: true,
                    word: { en: 'The short way', vi: 'Đi lối tắt tới chỗ cũ' },
                };
        }
        if (stage === 'door')
            yield {
                kind: 'door',
                id: 'door',
                ...DOOR,
                over: 0.9,
                tells: true,
                word: game.read
                    ? { en: 'Get into the truck', vi: 'Vào xe' }
                    : {
                          en: 'Read the paper on the door',
                          vi: 'Đọc tờ giấy trên cửa xe',
                      },
            };
        if (stage === 'cab')
            for (const id of Object.keys(FOLDERS) as FolderId[])
                if (!game.searched.includes(id))
                    yield {
                        kind: 'folder',
                        id,
                        ...FOLDERS[id],
                        over: 0.35,
                        tells: true,
                        word: folders[id].word,
                        hold: {
                            part: () =>
                                searching === id ? searched / SEARCH : 0,
                        },
                    };
        if (stage === 'leave' && isBusy())
            yield {
                kind: 'leave',
                id: 'leave',
                ...CAB_DOOR,
                over: 0.5,
                tells: true,
                word: { en: 'Jump out', vi: 'Nhảy ra khỏi xe' },
            };
        if (game.sent && isOut()) return;
        // The phone is always there, but never in the way of something else.
        const noise = noiseNow();
        if (
            (isLeg(stage) && !cue.busy) ||
            (noise && guard.phase !== 'lured' && guard.phase !== 'eat')
        )
            yield {
                kind: 'phone',
                id: noise ?? 'again',
                x: you.x,
                z: you.z - 1.3,
                y: you.y,
                over: 2.1,
                tells: true,
                word: noise
                    ? {
                          en: 'Ask Linh for a noise',
                          vi: 'Nhờ Linh gây tiếng động',
                      }
                    : { en: 'Hear it again', vi: 'Nghe Linh nói lại' },
            };
    }
    function act(near: Near) {
        switch (near.kind) {
            case 'folk':
                faceTo(you, binh);
                return say([said.folder]);
            case 'climb':
                return makeNoise('tin', CLIMB, legs[0].wrong);
            case 'short': {
                game.sent = false;
                guard = calm(random);
                if (inCab()) walk.put(IN_CAB, IN_CAB.face);
                else {
                    const spot = restOf(game.stage) ?? REST.hole;
                    walk.put(spot, spot.face);
                }
                notes.hide();
                const leg = legNow();
                if (leg) say([leg.whisper]);
                // What was solved before stays solved, but it stares at the way again where a noise is still to come.
                if (noiseNow() && !inCab()) enter(game.stage);
                return emit({ type: 'mission' });
            }
            case 'phone': {
                const leg = legNow();
                if (leg) return say([leg.whisper]);
                const id = noiseNow();
                if (!id) return;
                asker.open(id, id === 'bin');
                leaves = 0;
                notes.hide();
                emit({ type: 'asked' });
                return emit({ type: 'hud' });
            }
            case 'door':
                if (!game.read) {
                    game.read = true;
                    reads = true;
                    return emit({ type: 'hud' });
                }
                reads = false;
                walk.put(IN_CAB, IN_CAB.face);
                guard = calm(random);
                notes.show({
                    kind: 'note',
                    head: { en: 'In the truck', vi: 'Trong buồng lái' },
                    text: {
                        en: 'Hold E to search. Let go when Kiki looks in at the window.',
                        vi: 'giữ E để lục. Kiki ngó vào cửa sổ thì thả E ra ngay. Nhớ lại xem bác Bình nói danh sách ở đâu.',
                    },
                });
                return enter('cab');
            case 'leave':
                return jumpOut();
        }
    }
    function jumpOut() {
        walk.put(MEET.bu, MEET.bu.face);
        notes.hide();
        enter('meet');
        cue.play(1.5, said.stop, () => {
            choosing = true;
            emit({ type: 'hud' });
        });
    }

    /** Where the last right noise was. */
    function obey(id: NoiseId, right: boolean) {
        const to = right
            ? noiseAt[id]
            : id === 'wall'
              ? { x: REST.ladders.x, y: 0.6, z: 0 }
              : FOOT;
        const sound = id === 'bin' ? 'clang' : id === 'wall' ? 'knock' : 'bell';
        const ring = () => {
            emit({ type: 'effect', name: sound, at: to });
            if (id === 'wall')
                cue.play(0.35, () =>
                    emit({ type: 'effect', name: sound, at: to }),
                );
            looksAt = to;
            if (right) {
                guard = lure(
                    id === 'bell' ? 14 : id === 'wall' ? 9 : TIMES.lured,
                );
                if (id !== 'bell') enter(after(game.stage));
            } else
                suspects(
                    {
                        en: 'Linh did just what you said.',
                        vi:
                            id === 'wall'
                                ? 'Linh gõ “in front of the truck”, trước đầu xe, ngay chỗ Bu! Cần “behind”, phía sau.'
                                : 'chuông kêu “at the bottom”, ở chân cầu thang, nên Kiki nhìn về phía này. Cần “at the top”, đầu trên.',
                    },
                    { en: 'Kiki turned to you', vi: 'Kiki quay về phía Bu' },
                );
            emit({ type: 'hud' });
        };
        if (id === 'bell') return cue.play(0.9, ring);
        flights.send(
            'stone',
            () => ({ x: to.x + 7, y: 6, z: to.z + 2 }),
            () => to,
            { high: 1.2, long: 0.9, then: ring },
        );
    }
    function answer(pieces: readonly string[]) {
        const own = asker.now!;
        const result = asker.say(pieces);
        const { right, line, because } = result;
        const isNear = own.near?.some(({ says }) => says === result.said);
        // The place may come first, with a comma after it.
        const placeFirst =
            /^(Behind|In front of|At the (?:top|bottom) of) (the truck|the stairs) /;
        const quote = result.said.replace(placeFirst, '$1 $2, ');
        emit({ type: 'answered', right });
        say([line]);
        if (right || isNear) {
            asker.close();
            obey(own.id, right);
        }
        if (right || !isNear)
            notes.show({
                kind: right ? 'right' : 'wrong',
                quote,
                text: because,
            });
        emit({ type: 'hud' });
        return { ...result, page: own.page };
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
        if (own.reply) {
            game.missed.answer = (game.missed.answer ?? 0) + 1;
            return say([own.reply]);
        }
        choosing = false;
        enter('end');
        finish();
    }
    function finish() {
        cue.play(
            0.4,
            said.learns,
            said.voice,
            said.out,
            () => {
                notes.hide();
                emit({ type: 'effect', name: 'flap', at: kiki });
                hook = true;
                emit({ type: 'hook' });
            },
            1.2,
            said.open,
            () => {
                slammed = true;
                emit({ type: 'effect', name: 'slam', at: HOOK });
            },
            0.45,
            () => emit({ type: 'effect', name: 'slam', at: HOOK }),
            1.3,
            () => enter('done'),
        );
    }
    function found(id: FolderId) {
        searching = undefined;
        searched = 0;
        game.searched.push(id);
        emit({ type: 'found', id });
        notes.show({
            kind: id === 'list' ? 'right' : 'note',
            head:
                id === 'list'
                    ? { en: 'The list!', vi: 'Tờ danh sách!' }
                    : { en: 'Not here', vi: 'Không phải' },
            text: folders[id].found,
        });
        if (id === 'duck') {
            emit({ type: 'effect', name: 'squeak', at: you });
            suspects(folders.duck.found, {
                en: 'Squeak!',
                vi: 'Kêu cái “chít”',
            });
        }
        if (id === 'list') {
            enter('leave');
            cue.play(0.4, said.list, said.song, () => {
                if (guard.phase === 'eat') say([said.eating]);
            });
        }
    }

    /** Where your feet are, and whether that is a mistake. */
    function feet() {
        const on = (() => {
            if (you.air > 0.12 || inCab()) return undefined;
            if (within(LEAVES, you)) return 'leaves';
            const tin = TINS.findIndex((at) => away(at, you) < 0.33);
            if (tin >= 0) return `tin-${tin}`;
            const [a, b] = LADDERS;
            const t =
                ((you.x - a.x) * (b.x - a.x) + (you.z - a.z) * (b.z - a.z)) /
                ((b.x - a.x) ** 2 + (b.z - a.z) ** 2);
            if (
                fell === undefined &&
                t > 0.1 &&
                t < 0.9 &&
                away(you, {
                    x: a.x + (b.x - a.x) * t,
                    z: a.z + (b.z - a.z) * t,
                }) < 0.25
            )
                return 'ladders';
            return undefined;
        })();
        if (on === wasOn) return;
        wasOn = on;
        if (!on) return;
        if (on === 'ladders') {
            fell = 0;
            emit({ type: 'effect', name: 'slam', at: you });
            return makeNoise('tin', you, legs[3].wrong);
        }
        if (on === 'leaves')
            return makeNoise(
                'rustle',
                you,
                game.stage === 'tanks'
                    ? legs[1].wrong
                    : {
                          en: 'Dry leaves are loud.',
                          vi: 'lá khô kêu rào rạo dưới chân. Đi đường khác nhé.',
                      },
            );
        makeNoise('tin', you);
        notes.show({
            kind: 'note',
            head: { en: 'A tin!', vi: 'Giẫm phải lon!' },
            text: {
                en: 'Kiki heard it. Hide, quick!',
                vi: 'Kiki nghe thấy và sắp quay lại. Nấp nhanh!',
            },
        });
    }

    // Everything as it was left
    if (begins)
        cue.play(
            0.6,
            said.where,
            said.folder,
            said.guard,
            said.balcony,
            legs[0].whisper,
        );
    else {
        if (game.sent) walk.put(REST.hole, Math.PI / 2);
        else if (inCab()) walk.put(IN_CAB, IN_CAB.face);
        else {
            const spot = restOf(game.stage);
            if (spot) walk.put(spot, spot.face);
        }
        if (
            !game.sent &&
            (isLeg(game.stage) || game.stage === 'bin' || game.stage === 'wall')
        )
            enter(game.stage);
        if (game.stage === 'meet') jumpOut();
        if (game.stage === 'end') {
            walk.put(MEET.bu, MEET.bu.face);
            finish();
        }
        if (game.stage === 'done') hook = true;
    }

    function moveKiki(time: number) {
        const { stage } = game;
        let to: Point = ROOF;
        let face = angle(ROOF, you);
        let crest = Math.min(1, game.level / MOST) * 0.8 + 0.1;
        const sees = guard.phase === 'look' || guard.phase === 'stare';
        if (hook) {
            to = { ...HOOK };
            face = HOOK.face - 0.9;
            crest = 1;
        } else if (stage === 'meet' || stage === 'end') {
            to = MEET.kiki;
            face = angle(kiki, you);
            crest = 1;
        } else if (inCab()) {
            to = PEEK;
            face = PEEK.face;
            if (guard.phase === 'alert') crest = 0.9;
        } else if (sees)
            face = looksAt ? angle(ROOF, looksAt) : angle(ROOF, you);
        else if (guard.phase === 'lured')
            face = looksAt ? angle(ROOF, looksAt) : face + Math.PI;
        else if (guard.phase === 'eat') face = -Math.PI / 2;
        else if (guard.phase === 'preen') face = angle(ROOF, you) + Math.PI;
        else crest = 1;
        const isFar = away(kiki, to) > 30;
        const k = isFar ? 1 : ease(4, time);
        kiki.flap = !isFar && away(kiki, to) + Math.abs(kiki.y - to.y) > 0.25;
        kiki.x += (to.x - kiki.x) * k;
        kiki.y += (to.y - kiki.y) * k;
        kiki.z += (to.z - kiki.z) * k;
        const turn = Math.atan2(
            Math.sin(face - kiki.face),
            Math.cos(face - kiki.face),
        );
        kiki.face += turn * ease(9, time);
        kiki.crest = crest;
    }

    const run = {
        walk,
        game,
        folks: { binh } as WithFolk['folks'],
        asker: asker as unknown as ReturnType<typeof createAsker>,
        notes,
        answer,
        choose,
        get guard() {
            return guard;
        },
        get hidden() {
            return isHidden();
        },
        get kiki() {
            return kiki;
        },
        /** In the cab you only see it at the window. */
        get kikiThere() {
            return (
                !inCab() ||
                guard.phase === 'look' ||
                (guard.phase === 'alert' && guard.left < 0.5)
            );
        },
        get fell() {
            return fell;
        },
        get choosing() {
            return choosing && !cue.busy;
        },
        get reads() {
            return reads;
        },
        get inCab() {
            return inCab();
        },
        get slammed() {
            return slammed || game.stage === 'done';
        },
        get hook() {
            return hook;
        },
        stone: () => flights.of('stone'),
        step(keys: Input & { hold?: boolean }, dt: number) {
            const time = Math.min(dt, 0.05);
            game.time += time;
            notes.step(time);
            cue.step(time);
            flights.step(time);
            const was = game.minute;
            if (!reads) game.minute = tick(game, time);
            if (fell !== undefined && (fell += time) > 6 && !isNearLadders())
                fell = undefined;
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
            const still = { ...keys, x: 0, z: 0, jump: false, use: false };
            if (asker.now) {
                leaves = keys.x !== 0 || keys.z !== 0 ? leaves + time : 0;
                if (leaves > 0.45) {
                    asker.close();
                    emit({ type: 'hud' });
                }
                walk.step(still, dt);
            } else if (out !== undefined) {
                walk.step(still, dt);
                out += time;
                if (out > OUT) sendBack();
            } else if (
                game.stage === 'meet' ||
                game.stage === 'end' ||
                game.stage === 'done'
            )
                walk.step(still, dt);
            else if (reads) {
                walk.step({ ...still, use: keys.use }, dt);
            } else
                walk.step(
                    inCab() ? { ...keys, jump: false } : keys,
                    dt,
                    inCab() ? 0.7 : 1,
                );
            walk.look();

            // Searching, with your paws in it
            const near = walk.near;
            if (
                game.stage === 'cab' &&
                near?.kind === 'folder' &&
                keys.hold &&
                out === undefined
            ) {
                if (searching !== near.id) searched = 0;
                searching = near.id as FolderId;
                searched += time;
                if (searched >= SEARCH) found(searching);
            } else {
                searching = undefined;
                searched = Math.max(0, searched - time * 2);
            }

            if (
                out === undefined &&
                game.stage !== 'meet' &&
                game.stage !== 'end' &&
                game.stage !== 'done'
            ) {
                feet();
                // Lunch
                if (inCab() && was < LUNCH_TIME && game.minute >= LUNCH_TIME) {
                    asker.close();
                    guard = { phase: 'eat', left: TIMES.eat, seen: false };
                    emit({ type: 'effect', name: 'bell', at: you });
                    if (game.stage === 'leave' && !cue.busy) say([said.eating]);
                    emit({ type: 'hud' });
                }
                if (!asker.now && !reads && !flights.busy) {
                    const before = guard.phase;
                    const next = watch(guard, isExposed(), time, random);
                    guard = next.guard;
                    if (guard.phase !== before) {
                        if (guard.phase === 'alert')
                            emit({ type: 'effect', name: 'notice', at: kiki });
                        if (guard.phase === 'preen') looksAt = undefined;
                        emit({ type: 'hud' });
                    }
                    if (next.spotted)
                        suspects(
                            inCab()
                                ? {
                                      en: 'It heard you search. Let go of E when it looks in.',
                                      vi: 'nó nghe tiếng lục đồ. Kiki ngó vào thì thả E ra ngay nhé.',
                                  }
                                : game.stage === 'table'
                                  ? legs[2].wrong
                                  : undefined,
                        );
                }
                // The end of a leg
                const { stage } = game;
                if (
                    isLeg(stage) &&
                    you.air < 0.1 &&
                    within(ENDS[stage], you) &&
                    (stage === 'hole' ||
                        stage === 'tanks' ||
                        stage === 'table' ||
                        stage === 'ladders')
                ) {
                    const leg = legs.find(({ id }) => id === stage)!;
                    emit({ type: 'passed' });
                    notes.show({
                        kind: 'right',
                        quote: leg.whisper.en,
                        text: {
                            en: leg.because.en,
                            vi: `${leg.whisper.vi} ${leg.because.vi}`,
                        },
                    });
                    enter(after(stage));
                }
            }
            moveKiki(time);
            if (away(you, binh) < 3.5 && !inCab()) lookAt(binh, you, time);
        },
        get goal(): Text {
            const { stage } = game;
            if (out !== undefined) return { en: 'Too loud!', vi: 'Lộ rồi!' };
            if (asker.now)
                return {
                    en: 'Say where the noise should be',
                    vi: 'Nói rõ: làm gì, ở chỗ nào',
                };
            if (game.sent && isOut())
                return {
                    en: 'Back to where you were, through the hole',
                    vi: 'Ra lỗ hổng, đi lối tắt về chỗ cũ',
                };
            const leg = legNow();
            if (leg) return leg.goal;
            switch (stage) {
                case 'bin':
                    return {
                        en: 'Kiki stares at the way: ask Linh for a loud noise',
                        vi: 'Kiki nhìn chằm chằm lối đi: nhờ Linh gây tiếng động',
                    };
                case 'wall':
                    return {
                        en: 'Make Kiki look behind the truck',
                        vi: 'Làm Kiki nhìn ra phía sau xe',
                    };
                case 'door':
                    return reads
                        ? {
                              en: 'Read it, then get in',
                              vi: 'Đọc tờ giấy, rồi vào xe',
                          }
                        : {
                              en: 'Go to the door of the truck',
                              vi: 'Tới cửa xe, lúc Kiki không nhìn',
                          };
                case 'cab':
                    return {
                        en: 'Find the list. Where did Mr. Binh say it is?',
                        vi: 'Tìm tờ danh sách. Bác Bình nói nó ở đâu?',
                    };
                case 'leave':
                    return guard.phase === 'eat' || guard.phase === 'lured'
                        ? {
                              en: 'Now! Jump out at the door',
                              vi: 'Ngay bây giờ! Ra cửa xe, nhảy xuống',
                          }
                        : {
                              en: 'Get out while Kiki is busy: think of the paper, or ask Linh',
                              vi: 'Ra lúc Kiki bận: nhớ tờ giấy trên cửa, hoặc nhờ Linh',
                          };
                case 'meet':
                    return {
                        en: 'Answer Kiki: what are you doing?',
                        vi: 'Trả lời Kiki: cậu đang làm gì?',
                    };
                default:
                    return {
                        en: 'Kiki has learned something new',
                        vi: 'Kiki vừa học được câu mới',
                    };
            }
        },
        get quest(): Text {
            return past(game, 'cab')
                ? { en: 'You have the list', vi: 'Đã có tờ danh sách' }
                : {
                      en: 'The list of names and houses is in the truck',
                      vi: 'Danh sách tên và số nhà nằm trong xe tải',
                  };
        },
        get mark(): Point | undefined {
            if (out !== undefined || asker.now) return undefined;
            if (game.sent && isOut()) return { x: FENCE.x, y: 1.9, z: 6.25 };
            if (game.stage === 'door') return { ...DOOR, y: 1.9 };
            if (
                game.stage === 'leave' &&
                (guard.phase === 'eat' || guard.phase === 'lured')
            )
                return { ...CAB_DOOR, y: 1.6 };
            return undefined;
        },
        get busy() {
            return (
                !!asker.now ||
                reads ||
                out !== undefined ||
                STAGES.indexOf(game.stage) >= STAGES.indexOf('meet')
            );
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return isNew(game);
        },
        get shot() {
            if (hook)
                return {
                    still: {
                        at: { x: HOOK.x + 0.5, y: HOOK.y + 0.9, z: HOOK.z },
                        from: {
                            x: HOOK.x + 2.2,
                            y: HOOK.y + 1.9,
                            z: HOOK.z + 4.6,
                        },
                    },
                };
            if (out !== undefined && !inCab())
                return {
                    still: {
                        at: { x: ROOF.x, y: ROOF.y + 0.2, z: ROOF.z },
                        from: {
                            x: ROOF.x + 1.6,
                            y: ROOF.y + 0.9,
                            z: ROOF.z + 4,
                        },
                    },
                };
            if (inCab())
                return {
                    still: {
                        at: { x: CAB.x, y: 0.85, z: CAB.z - 0.3 },
                        from: { x: CAB.x, y: 1.9, z: CAB.z + 5 },
                    },
                };
            if (game.stage === 'meet' || game.stage === 'end')
                return { still: between(you, kiki, 0.95) };
            if (reads)
                return {
                    still: {
                        at: { ...DOOR, y: 1 },
                        from: { x: DOOR.x + 0.6, y: 1.9, z: DOOR.z + 4.4 },
                    },
                };
            // You and the guard in one picture: what it does is half of the game.
            const x = you.x * 0.62 + (ROOF.x + 1.5) * 0.38;
            const z = Math.max(1.2, you.z * 0.6 + ROOF.z * 0.4);
            return {
                still: {
                    at: { x, y: 0.9, z },
                    from: { x: x + 1.2, y: 9.2, z: z + 10.2 },
                },
            };
        },
        get pose() {
            return { digs: searching !== undefined };
        },
        tune: 'sneak',
        timed: (on: boolean) => asker.time(on),
        nudge: () =>
            out !== undefined || asker.now
                ? undefined
                : game.stage === 'cab'
                  ? said.folder
                  : legNow()?.whisper,
        /** The way is the puzzle: the meaning comes when you have gone it. */
        hidesMeaning: ({ en }: Line) =>
            (en === said.folder.en && !game.searched.includes('list')) ||
            legs.some(
                ({ id, whisper }) => whisper.en === en && !past(game, id),
            ),
        save: () => store.save(game),
        probe: (): object => ({
            game,
            asking: asker.now?.id,
            guard,
            hidden: isHidden(),
            reason: notes.now?.text.vi,
            goal: run.goal.vi,
            cue: cue.busy,
            choosing: run.choosing,
            out,
        }),
    } satisfies Run & Record<string, unknown>;
    const isNearLadders = () => LADDERS.some((at) => away(at, you) < 1);
    return run;
}
export type YardRun = ReturnType<typeof createRun>;
