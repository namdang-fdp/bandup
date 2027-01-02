import type { Input } from '@/features/town/engine/player';
import { MOODS } from '@/features/town/engine/sky';
import type { Line, Text } from '../../../../data/types';
import type {
    Point,
    Run,
    StreetEvent,
    Target,
} from '../../../../street/chapter';
import { lookAt } from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { createAsker } from '../../place/ask';
import { createCue } from '../../place/cue';
import {
    between,
    bodyOf,
    faceTo,
    folk,
    type Folk,
    type WithFolk,
} from '../../place/folk';
import { funTargets } from '../../place/fun';
import { createNotes } from '../../place/notes';
import {
    AT_CART,
    bellOf,
    CART_END,
    CART_TOP,
    HOUSE,
    insideOf,
    LINH_TOP,
    LOOK_TOP,
    map,
    shutOf,
    stepOf,
    TRACK,
    WINDOW,
} from '../data/map';
import {
    asks,
    doors,
    forks,
    isFree,
    road,
    said,
    type AskId,
    type DoorId,
} from '../data/talk';
import {
    isDoor,
    isNew,
    past,
    ROUTE,
    STAGES,
    store,
    WAIT,
    type Saved,
    type Stage,
} from '../logic/game';
import { createChase, heightAt } from './chase';

export type Event =
    | StreetEvent
    | { type: 'hud' }
    | { type: 'asked' }
    | { type: 'answered'; right: boolean }
    | { type: 'chosen'; right: boolean }
    /** Through a towel, or down a way. */
    | { type: 'passed'; right: boolean }
    | { type: 'fun'; id: string };
type Solid = [number, number, number, number, number];
type Near = Target & { kind: 'bell' | 'box' | 'folk' | 'fun'; id: string };
const DOORS: readonly DoorId[] = ['sau', 'minh', 'linh'];
/** The edge of the cart next to you: its middle is further away than a paw reaches. */
const sideOf = (you: Point, { x, z }: Point) => ({
    x: Math.max(x - 0.6, Math.min(x + 0.6, you.x)),
    z: Math.max(z - 0.45, Math.min(z + 0.45, you.z)),
});
/** What you have shown, from 0 to 3. */
const shown = ({ stage }: Saved) => Math.min(3, STAGES.indexOf(stage));

export function createRun(game: Saved, emit: (event: Event) => void) {
    const notes = createNotes(() => emit({ type: 'hud' }));
    const folks = {} as Record<DoorId, Folk>;
    for (const id of DOORS) {
        folks[id] = folk(insideOf(id), insideOf(id).y);
        folks[id].away = !past(game, id);
    }
    /** Somebody behind a shut door speaks from there. */
    const from = ({ who }: Line): Point | undefined => {
        const own = DOORS.find((id) => id === who);
        if (own && folks[own].away)
            return {
                ...insideOf(own),
                z: insideOf(own).z + 0.8,
                y: insideOf(own).y + 1.5,
            };
        return undefined;
    };
    const say = (lines: readonly Line[]) =>
        emit({ type: 'say', lines, from: lines[0] && from(lines[0]) });
    const cue = createCue((line) => say([line]));
    const asker = createAsker(asks, game.missed);
    /** At which door a question is open, and how long you have taken. */
    let door: DoorId | undefined;
    let waited = 0;
    let round = 0;
    let timed = true;
    let leaves = 0;
    /** The camera is at the top of the hill. */
    let shows = false;
    const cart = { ...CART_TOP };
    let rolls = 0;
    /** A short dark moment between two places. */
    let curtain = 0;
    let parrots = 0;
    let fly: number | undefined;
    let chase: ReturnType<typeof newChase> | undefined;

    const walk = createWalker<Near>(map, emit, {
        at: map.place.spawn,
        solids: () => [
            ...(past(game, 'linh')
                ? []
                : [
                      [
                          CART_TOP.x - 0.9,
                          CART_TOP.x + 0.9,
                          CART_TOP.z - 0.5,
                          CART_TOP.z + 0.5,
                          9,
                      ] as Solid,
                  ]),
            ...DOORS.filter((id) => !past(game, id)).map(shutOf),
            ...DOORS.filter((id) => past(game, id)).map((id) =>
                bodyOf(folks[id], 0.2),
            ),
            ...(past(game, 'chase')
                ? [
                      [
                          CART_END.x - 0.75,
                          CART_END.x + 0.75,
                          CART_END.z - 0.6,
                          CART_END.z + 0.6,
                          1.4,
                      ] as Solid,
                  ]
                : []),
        ],
        targets,
        act,
    });
    const { you } = walk;

    function enter(stage: Stage) {
        game.stage = stage;
        emit({ type: 'mission' });
        emit({ type: 'hud' });
    }
    function* targets(): Generator<Near> {
        const { stage } = game;
        if (door || cue.busy) return;
        if (isDoor(stage)) {
            yield {
                kind: 'bell',
                id: stage,
                ...bellOf(stage),
                over: 0.5,
                tells: true,
                word: { en: 'Ring the bell', vi: 'Bấm chuông' },
            };
            for (const id of DOORS)
                if (past(game, id))
                    yield {
                        kind: 'folk',
                        id,
                        ...folks[id],
                        over: 1.5,
                        tells: true,
                        word: 'talk',
                    };
            for (const each of funTargets(['muc'])) yield each as Near;
        }
        if ((stage === 'why' || stage === 'know') && !asker.now)
            yield {
                kind: 'box',
                id: 'box',
                // The side you come from, wherever that is
                ...sideOf(you, CART_END),
                y: 1,
                over: 0.9,
                tells: true,
                word: { en: 'Talk to the box', vi: 'Nói chuyện với cái thùng' },
            };
    }
    function act(near: Near) {
        switch (near.kind) {
            case 'fun':
                return emit({ type: 'fun', id: near.id });
            case 'folk':
                return say([near.id === 'sau' ? said.you : said.friends]);
            case 'bell': {
                const id = near.id as DoorId;
                notes.hide();
                emit({ type: 'effect', name: 'ding', at: near });
                walk.put(stepOf(id), Math.PI);
                door = id;
                const first = id === 'sau' && !game.missed.sau;
                cue.play(
                    0.5,
                    ...(first ? [said.third, said.real, said.anybody] : []),
                    doors[id].question,
                    listen,
                );
                return emit({ type: 'hud' });
            }
            case 'box':
                asker.open(game.stage as AskId, game.stage === 'why');
                leaves = 0;
                notes.hide();
                faceTo(you, CART_END);
                emit({ type: 'asked' });
                return emit({ type: 'hud' });
        }
    }
    /** The question is out: now it is your turn. */
    function listen() {
        waited = 0;
        round += 1;
        emit({ type: 'hud' });
    }
    function choose(id: string) {
        if (!door || cue.busy) return;
        const own = doors[door];
        const reply = own.replies.find((each) => each.id === id)!;
        const right = own.right(game.cat) === id;
        const host = door;
        emit({ type: 'chosen', right });
        notes.show({
            kind: right ? 'right' : 'near',
            quote: reply.text.en,
            text:
                right || host !== 'sau'
                    ? reply.because
                    : {
                          en: reply.because.en,
                          vi: `nhìn lại cửa sổ đi, con mèo không làm việc đó. ${reply.because.vi}`,
                      },
        });
        if (!right) {
            game.missed[host] = (game.missed[host] ?? 0) + 1;
            cue.play(own.hm, own.question, listen);
            return emit({ type: 'hud' });
        }
        door = undefined;
        folks[host].away = false;
        emit({ type: 'effect', name: 'door', at: stepOf(host) });
        if (host === 'linh') {
            enter('top');
            return leave();
        }
        enter(host === 'sau' ? 'minh' : 'linh');
        cue.play(0.5, host === 'sau' ? said.you : said.friends, () =>
            emit({ type: 'hud' }),
        );
    }
    /** From Linh's door to the run. */
    function leave() {
        folks.linh.away = false;
        cue.play(
            0.5,
            said.listens,
            () => {
                shows = true;
                notes.hide();
                walk.put(LOOK_TOP, LOOK_TOP.face);
                Object.assign(folks.linh, LINH_TOP);
            },
            0.9,
            said.look,
            () => {
                rolls = 0.01;
                emit({ type: 'effect', name: 'rattle', at: CART_TOP });
            },
            0.5,
            said.help,
            said.photos,
            startChase,
        );
    }

    function newChase() {
        return createChase(game, {
            begins: (item) => {
                game.way = chase?.index ?? game.way;
                say([item.kind === 'road' ? item.own.question : item.own.call]);
                emit({ type: 'hud' });
            },
            passes: ({ id, right, said: words, because }) => {
                const asked = road.find((each) => each.id === id);
                emit({ type: 'passed', right });
                notes.show({
                    kind: right ? 'right' : 'wrong',
                    quote: words,
                    text: {
                        en: because,
                        vi: asked
                            ? `Kiki hỏi: ${asked.question.vi} ${because}`
                            : because,
                    },
                });
                emit({ type: 'hud' });
            },
            over: () => {
                cue.play(
                    1.2,
                    () => {
                        curtain = 1.5;
                        emit({ type: 'hud' });
                    },
                    0.35,
                    () => {
                        chase = undefined;
                        enter('why');
                        arriveInYard();
                    },
                );
            },
        });
    }
    function startChase() {
        curtain = 2.6;
        shows = false;
        rolls = 0;
        notes.hide();
        if (game.stage !== 'chase') enter('chase');
        chase = newChase();
        chase.time(timed);
        placeOnTrack();
        const own = chase;
        cue.play(2.2, () => own.begin());
        emit({ type: 'hud' });
    }
    /** The last metre where a foot was heard. */
    let foot = 0;
    function placeOnTrack() {
        if (!chase) return;
        if (Math.abs(chase.s - foot) > 1.05) {
            foot = chase.s;
            emit({ type: 'step', wet: false, run: true });
        }
        const { s, x, speed, stuck } = chase;
        const back = stuck !== undefined && stuck > 1.3;
        Object.assign(you, {
            x: TRACK.x + x,
            z: TRACK.z - s,
            y: TRACK.y + heightAt(s),
            air: 0,
            speed: Math.abs(speed),
            face: back ? 0 : Math.PI,
            pace: Math.min(1, Math.abs(speed) / 2.5),
        });
        you.stride += Math.abs(speed) * 0.045 * 1.2;
    }
    function arriveInYard() {
        Object.assign(cart, CART_END);
        walk.put(AT_CART, AT_CART.face);
        Object.assign(you, { speed: 0, pace: 0 });
        if (game.stage === 'why')
            notes.show({
                kind: 'note',
                head: { en: 'It is in the box', vi: 'Nó ở trong thùng' },
                text: {
                    en: 'The cart has stopped. Kiki pulled the lid over itself.',
                    vi: 'xe dừng ở bãi rồi. Kiki chui vào thùng của Bu và đậy nắp lại. Lại gần bấm E để hỏi nó.',
                },
            });
    }
    function answer(pieces: readonly string[]) {
        const own = asker.now!;
        const result = asker.say(pieces);
        const { right, line, because } = result;
        const free = isFree(result.said);
        const isNear = own.near?.some(({ says }) => says === result.said);
        if (free)
            game.missed[own.id] = Math.max(0, (game.missed[own.id] ?? 1) - 1);
        emit({ type: 'answered', right });
        say([line]);
        notes.show({
            kind: right ? 'right' : isNear ? 'near' : 'wrong',
            quote: result.said,
            text: because,
        });
        if (right) {
            asker.close();
            if (own.id === 'why') {
                enter('know');
                cue.play(2.6, () => emit({ type: 'hud' }));
            } else {
                enter('end');
                finish(3.6);
            }
        }
        emit({ type: 'hud' });
        return { ...result, help: result.help && !free, page: own.page };
    }
    function finish(after: number) {
        cue.play(
            after,
            said.five,
            () => {
                fly = 0;
                notes.hide();
                emit({ type: 'effect', name: 'flap', at: CART_END });
            },
            0.9,
            said.roof,
            0.8,
            () => {
                enter('done');
            },
        );
    }

    // Everything as it was left
    switch (game.stage) {
        case 'minh':
        case 'linh':
            walk.put(stepOf(game.stage === 'minh' ? 'sau' : 'minh'), 0);
            break;
        case 'top':
            walk.put(stepOf('linh'), Math.PI);
            leave();
            break;
        case 'chase':
            startChase();
            break;
        case 'why':
        case 'know':
        case 'end':
        case 'done':
            arriveInYard();
            if (game.stage === 'end') finish(0.6);
            if (game.stage === 'done') fly = 12;
    }

    const run = {
        walk,
        game,
        folks: folks as WithFolk['folks'],
        asker: asker as unknown as ReturnType<typeof createAsker>,
        notes,
        cart,
        answer,
        choose,
        /** The door where a question waits for an answer. */
        get choosing() {
            return cue.busy ? undefined : door;
        },
        get asksAt() {
            return door;
        },
        get round() {
            return round;
        },
        get limit() {
            return timed && door && (door !== 'sau' || !!game.missed.sau)
                ? WAIT - waited
                : undefined;
        },
        get chase() {
            return chase;
        },
        get curtain() {
            return curtain > 0;
        },
        get rolls() {
            return rolls;
        },
        get fly() {
            return fly;
        },
        /** Kiki sits in the box with the lid on. */
        get isHiding() {
            return (
                ['why', 'know', 'end'].includes(game.stage) && fly === undefined
            );
        },
        /** The false Bu speaks. */
        get parrots() {
            return parrots > 0;
        },
        get showsTop() {
            return shows;
        },
        /** How high Kiki is with the box: first it boasts, then it is gone. */
        get height() {
            if (fly === undefined) return 0;
            return (
                Math.min(1, fly) ** 2 * 1.3 + Math.max(0, fly - 5.2) ** 2 * 1.6
            );
        },
        isOpen: (id: DoorId) => past(game, id),
        step(keys: Input & { hold?: boolean }, dt: number) {
            const time = Math.min(dt, 0.05);
            game.time += time;
            notes.step(time);
            cue.step(time);
            parrots = Math.max(0, parrots - time);
            if (curtain > 0 && (curtain -= time) <= 0) emit({ type: 'hud' });
            if (rolls) {
                rolls += time;
                cart.x = CART_TOP.x - Math.max(0, rolls - 1.2) ** 2 * 0.55;
                cart.z = CART_TOP.z + Math.sin(rolls * 9) * 0.03;
                cart.y = map.place.groundAt(cart.x, CART_TOP.z);
            }
            if (fly !== undefined && fly < 12) fly += time;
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
            // The false Bu answers, if you do not
            if (
                door &&
                !cue.busy &&
                run.limit !== undefined &&
                (waited += time) > WAIT
            ) {
                const own = doors[door];
                notes.show({
                    kind: 'note',
                    head: {
                        en: 'The false Bu was quicker',
                        vi: 'Bu giả nhanh miệng hơn',
                    },
                    text: {
                        en: 'The question comes again.',
                        vi: 'Kiki đáp bừa bằng giọng Bu, cửa vẫn đóng. Nghe lại câu hỏi nhé.',
                    },
                });
                parrots = 2.4;
                cue.play(said.parrot, own.hm, own.question, listen);
                emit({ type: 'hud' });
            }
            const still = { ...keys, x: 0, z: 0, jump: false, use: false };
            if (chase) {
                walk.wait(time);
                chase.step(keys.x, time);
                placeOnTrack();
                walk.look();
                return;
            }
            if (asker.now) {
                leaves = keys.x !== 0 || keys.z !== 0 ? leaves + time : 0;
                if (leaves > 0.45) {
                    asker.close();
                    emit({ type: 'hud' });
                }
                walk.step(still, dt);
            } else if (
                door ||
                shows ||
                ['top', 'end', 'done', 'chase'].includes(game.stage)
            )
                walk.step(still, dt);
            else walk.step(keys, dt);
            walk.look();
            for (const id of DOORS)
                if (!folks[id].away && !shows) lookAt(folks[id], you, time);
        },
        get goal(): Text {
            const { stage } = game;
            if (door)
                return {
                    en: 'Show that you are the real Bu: answer the question',
                    vi: 'Đáp đúng câu hỏi để chứng minh là Bu thật',
                };
            if (isDoor(stage)) {
                const n = HOUSE[stage];
                return {
                    en: `Show that you are the real Bu: ring at number ${n} · ${shown(game)}/3`,
                    vi: `Chứng minh bạn là Bu thật: bấm chuông số ${n} · ${shown(game)}/3`,
                };
            }
            if (chase) {
                const { item } = chase;
                if (!chase.asks)
                    return {
                        en: "Run after Bu's box!",
                        vi: 'Đuổi theo thùng đồ của Bu!',
                    };
                if (item?.kind === 'fork')
                    return {
                        en: 'Which way? Listen!',
                        vi: 'Rẽ lối nào? Nghe xem!',
                    };
                return {
                    en: 'Run through the towel with the right answer',
                    vi: 'Chạy qua tấm khăn có câu đáp đúng',
                };
            }
            if (stage === 'top' || stage === 'chase')
                return {
                    en: "Run after Bu's box!",
                    vi: 'Đuổi theo thùng đồ của Bu!',
                };
            if (asker.now)
                return {
                    en: 'Put the question together',
                    vi: 'Ghép câu để hỏi Kiki',
                };
            if (stage === 'why')
                return {
                    en: 'Ask Kiki why it is hiding',
                    vi: 'Hỏi Kiki vì sao nó đang trốn',
                };
            if (stage === 'know')
                return {
                    en: 'Ask whether it understands you',
                    vi: 'Hỏi xem nó có hiểu Bu không',
                };
            return {
                en: 'Kiki does not understand the questions',
                vi: 'Kiki không hiểu câu hỏi',
            };
        },
        get quest(): Text {
            if (isDoor(game.stage))
                return {
                    en: "Kiki speaks in Bu's voice, so nobody opens",
                    vi: 'Kiki giả giọng Bu, nên không ai mở cửa',
                };
            if (past(game, 'chase'))
                return {
                    en: 'The last box of Bu',
                    vi: 'Thùng đồ cuối cùng của Bu',
                };
            return {
                en: `The photos are in the box${chase ? ` · ${Math.min(9, chase.index)}/${ROUTE.length}` : ''}`,
                vi: `Ảnh của Bu ở trong thùng${chase ? ` · ${Math.min(9, chase.index)}/${ROUTE.length}` : ''}`,
            };
        },
        get mark(): Point | undefined {
            if (door || cue.busy || chase || asker.now) return undefined;
            if (isDoor(game.stage)) {
                const at = bellOf(game.stage);
                return { ...at, y: at.y + 0.95 };
            }
            if (game.stage === 'why' || game.stage === 'know')
                return { x: CART_END.x, z: CART_END.z, y: 2.05 };
            return undefined;
        },
        get busy() {
            return (
                !!door ||
                !!chase ||
                !!asker.now ||
                shows ||
                ['top', 'chase', 'end', 'done'].includes(game.stage)
            );
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return isNew(game);
        },
        get shot() {
            if (chase) {
                const { x } = chase;
                const s = chase.s + Math.max(0, chase.speed) / 2.2;
                const y = TRACK.y + heightAt(s);
                return {
                    still: {
                        at: {
                            x: TRACK.x + x * 0.55,
                            y: y + 0.5,
                            z: TRACK.z - s - 7,
                        },
                        from: {
                            x: TRACK.x + x * 0.6,
                            y: y + 4.1,
                            z: TRACK.z - s + 8.5,
                        },
                    },
                };
            }
            if (shows)
                return {
                    still: {
                        at: {
                            x: cart.x - 1.2,
                            y: CART_TOP.y + 0.7,
                            z: CART_TOP.z,
                        },
                        from: {
                            x: cart.x - 3.2,
                            y: CART_TOP.y + 2.6,
                            z: CART_TOP.z + 6,
                        },
                    },
                };
            if (door === 'sau')
                return {
                    still: {
                        at: {
                            x: (WINDOW.x + you.x) / 2 + 0.3,
                            y: you.y + 1.15,
                            z: WINDOW.z,
                        },
                        from: {
                            x: (WINDOW.x + you.x) / 2 + 0.6,
                            y: you.y + 2.05,
                            z: WINDOW.z + 5.6,
                        },
                    },
                };
            if (door || game.stage === 'top') {
                const id = door ?? 'linh';
                return {
                    still: {
                        at: {
                            x: stepOf(id).x + 0.5,
                            y: you.y + 1.2,
                            z: stepOf(id).z - 0.8,
                        },
                        from: {
                            x: stepOf(id).x + 1.7,
                            y: you.y + 2.15,
                            z: stepOf(id).z + 4.2,
                        },
                    },
                };
            }
            if (fly !== undefined)
                return {
                    still: {
                        at: { x: -22, y: 0.9 + Math.min(1, fly) * 1.8, z: 0 },
                        from: { x: -23.4, y: 2, z: 9 },
                    },
                };
            if (past(game, 'chase'))
                return { still: between(you, { ...CART_END, y: 0.3 }, 1) };
            return undefined;
        },
        /** At the end the sun goes down. */
        get sky() {
            return fly !== undefined ? { mood: MOODS.night } : undefined;
        },
        get tune() {
            return chase ? 'cart' : 'morning';
        },
        timed: (on: boolean) => {
            timed = on;
            asker.time(on);
            chase?.time(on);
        },
        nudge: () => undefined,
        /** The question is the puzzle, and so is the way. */
        hidesMeaning: ({ en }: Line) =>
            DOORS.some(
                (id) => doors[id].question.en === en && !past(game, id),
            ) ||
            [
                ...road.map(({ id, question }) => [id, question] as const),
                ...forks.map(({ id, call }) => [id, call] as const),
            ].some(
                ([id, line]) =>
                    line.en === en &&
                    !past(game, 'chase') &&
                    ROUTE.indexOf(id) >= game.way,
            ),
        save: () => store.save(game),
        probe: (): object => ({
            game,
            door,
            choosing: run.choosing,
            asking: asker.now?.id,
            item: chase?.item && {
                kind: chase.item.kind,
                id: chase.item.own.id,
                order: 'order' in chase.item ? chase.item.order : undefined,
                at: chase.item.at,
            },
            s: chase?.s,
            lx: chase?.x,
            stuck: chase?.stuck,
            mark: run.mark,
            reason: notes.now?.text.vi,
            goal: run.goal.vi,
            cue: cue.busy,
        }),
    } satisfies Run & Record<string, unknown>;
    return run;
}
export type HillChase = ReturnType<typeof createRun>;
export type HillGame = HillChase;
