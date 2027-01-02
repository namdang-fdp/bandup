/** Chapter 1 while it runs: four helps, three pieces of news, and tomorrow. Draws nothing. */
import { MOODS } from '@/features/town/engine/sky';
import type { Point, Run, Shot, Target } from '../../../../street/chapter';
import {
    person,
    stand,
    turnTo,
    walkTo,
    type Person,
} from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { HELP_AFTER, sentence } from '../../../../street/logic/sentence';
import type { Spot } from '../../../../street/logic/spot';
import { signOf } from '../../place/town';
import {
    bodies,
    createReasons,
    createTeller,
    stepBeside,
    lookFrom,
    STILL,
    type Emit,
    type Event,
    type Keys,
} from '../../kit/stage';
import { judge } from '../../kit/words';
import {
    BOARD,
    CART,
    FRONT,
    HAND,
    helpAt,
    KHANG_WAY,
    map,
    OTHERS,
    PEOPLE,
    ropeAt,
    SHELF,
    SHOPS,
    SPEAKER,
    START,
    TABLE,
    trayAt,
    VOICE,
} from '../data/map';
import {
    clockOf,
    goals,
    HELPS,
    NEWS,
    news,
    puzzles,
    quest,
    RIGHT,
    said,
    TIMES,
    TRAYS,
    words,
    type HelpId,
    type NewsId,
    type Tray,
} from '../data/talk';
import {
    counts,
    nextHelp,
    nextNews,
    store,
    TIME,
    type Game,
} from '../logic/game';

export type Near = Target &
    (
        | { kind: 'help'; id: HelpId }
        | { kind: 'shelf' | 'khang' | 'speaker' | 'board' | 'put' | 'ba' }
        | { kind: 'rope'; id: string }
        | { kind: 'tray'; id: string }
        | { kind: 'clock' }
    );

/** What the clock lets you see, for so many seconds. */
export type Tomorrow = {
    id: NewsId;
    right: boolean;
    set: string | number;
    time: number;
};
export const LASTS = 13;
/** You may go back after so long. */
const SKIP = 2;
/** Seconds the hand of the clock is held. */
const PULL = 1.1;
/** The cart goes down this far while you look for words, and comes up again. */
const TIPPED = 0.34;

export function createRun(saved: Game, emit: Emit) {
    const game: Game = {
        ...saved,
        helped: [...saved.helped],
        solved: [...saved.solved],
        missed: { ...saved.missed },
    };
    const teller = createTeller(emit);
    const reasons = createReasons(emit);
    let timed = true;
    let asking: HelpId | undefined;
    /** The pieces lie there, or you wait for an answer. */
    let ready = false;
    let turning = false;
    let carries: 'box' | Tray | undefined =
        game.helped.includes('box') && !game.stored ? 'box' : undefined;
    let tomorrow: Tomorrow | undefined;
    let pulled = 0;
    let tip = game.helped.includes('apples') ? 0 : 0.1;
    let lost = 0;
    /** The last scene at the loudspeaker. */
    let hook = false;
    const helped = (id: HelpId) => game.helped.includes(id);

    const ba = person(
        helped('box')
            ? PEOPLE.baFront
            : helped('apples')
              ? PEOPLE.baBox
              : PEOPLE.ba,
    );
    const thu = person(PEOPLE.thu);
    const khang = person(
        game.helped.length === HELPS.length
            ? { ...KHANG_WAY[KHANG_WAY.length - 1], face: 0.3 }
            : PEOPLE.khang,
    );
    const guest = person(helped('bus') ? PEOPLE.queue : PEOPLE.guest);
    const others = OTHERS.map(person);
    let khangAt = game.helped.length === HELPS.length ? KHANG_WAY.length : 0;

    const change = () => emit({ type: 'change' });
    const keep = () => emit({ type: 'mission' });

    function* targets(): Generator<Near> {
        if (asking || teller.waits || tomorrow || turning || hook) return;
        const { stage } = game;
        if (stage === 'help') {
            if (carries === 'box') {
                yield {
                    kind: 'shelf',
                    ...SHELF,
                    z: SHELF.z + 0.5,
                    y: 1.3,
                    word: words.put,
                    tells: true,
                };
                return;
            }
            for (const id of HELPS) {
                if (helped(id) || (id === 'box' && !helped('apples'))) continue;
                yield {
                    kind: 'help',
                    id,
                    ...helpAt[id],
                    word: words.help,
                    tells: true,
                };
            }
            if (!nextHelp(game) && khangAt >= KHANG_WAY.length)
                yield {
                    kind: 'khang',
                    x: khang.x,
                    z: khang.z,
                    y: 1.7,
                    word: words.help,
                    tells: true,
                };
            return;
        }
        if (stage === 'end')
            return yield {
                kind: 'ba',
                x: ba.x,
                z: ba.z,
                y: 1.75,
                word: words.help,
                tells: true,
            };
        const id = stage === 'news' ? nextNews(game) : undefined;
        if (!id) return;
        yield { kind: 'speaker', ...SPEAKER, word: words.listen, tells: true };
        if (!game.heard) return;
        if (game.set !== undefined && typeof carries !== 'number')
            yield {
                kind: 'clock',
                ...HAND,
                word: words.pull,
                tells: true,
                hold: { part: () => pulled / PULL },
            };
        if (id === 'wind')
            for (const shop of SHOPS)
                if (game.set !== shop)
                    yield {
                        kind: 'rope',
                        id: shop,
                        ...ropeAt(shop),
                        y: 1.5,
                        word: words.tie,
                        tells: true,
                    };
        if (id === 'bus')
            yield { kind: 'board', ...BOARD, word: words.turn, tells: true };
        if (id === 'bread') {
            if (typeof carries === 'number')
                yield {
                    kind: 'put',
                    ...FRONT,
                    y: 1.2,
                    word: words.put,
                    tells: true,
                };
            for (const tray of TRAYS)
                if (tray !== carries && tray !== game.set)
                    yield {
                        kind: 'tray',
                        id: `${tray}`,
                        ...trayAt(tray),
                        z: TABLE.z + 0.7,
                        y: 1.95,
                        word: words.tray(tray),
                        tells: true,
                    };
        }
    }

    function act(near: Near) {
        switch (near.kind) {
            case 'help':
                asking = near.id;
                ready = true;
                reasons.clear();
                change();
                break;
            case 'shelf':
                carries = undefined;
                game.stored = true;
                emit({ type: 'effect', name: 'drop', at: SHELF });
                keep();
                break;
            case 'khang':
                teller.say(said.khang, () => {
                    game.met = true;
                    game.stage = 'news';
                    reasons.clear();
                    keep();
                });
                break;
            case 'speaker':
                listen();
                break;
            case 'rope':
                game.set = near.id;
                emit({ type: 'effect', name: 'zip', at: near });
                keep();
                break;
            case 'board':
                turning = true;
                change();
                break;
            case 'tray':
                // The one that lay at the bakery goes back to the table.
                if (game.set !== undefined) game.set = undefined;
                carries = Number(near.id) as Tray;
                emit({ type: 'effect', name: 'rustle', at: near });
                change();
                break;
            case 'put':
                game.set = carries as Tray;
                carries = undefined;
                emit({ type: 'effect', name: 'drop', at: FRONT });
                keep();
                break;
            case 'ba':
                teller.say([said.safe], startHook);
                break;
        }
    }

    function listen() {
        const id = nextNews(game);
        if (!id) return;
        const first = !game.heard;
        game.heard = true;
        reasons.clear();
        emit({ type: 'effect', name: 'notice', at: SPEAKER });
        teller.say([news[id].line], undefined, VOICE);
        if (first) keep();
    }

    function startHook() {
        hook = true;
        emit({ type: 'blink' });
        walk.put({ x: 16.2, z: 0.2 }, -2.4);
        Object.assign(thu, { x: 13.2, z: 0.5, face: 0.5 });
        Object.assign(khang, { x: 17.6, z: -1.6, face: -0.4 });
        emit({ type: 'effect', name: 'fizz', at: SPEAKER });
        teller.pause(1.2, () =>
            teller.say(
                [said.hook],
                () =>
                    teller.say([said.late, said.three], () => {
                        game.stage = 'done';
                        keep();
                        emit({ type: 'over' });
                    }),
                VOICE,
            ),
        );
    }

    function seeTomorrow() {
        const id = nextNews(game);
        if (!id || game.set === undefined) return;
        pulled = 0;
        tomorrow = {
            id,
            set: game.set,
            right: game.set === RIGHT[id],
            time: 0,
        };
        reasons.clear();
        emit({ type: 'blink' });
        emit({ type: 'effect', name: 'turnDay', at: HAND });
        change();
    }
    function comeBack() {
        if (!tomorrow) return;
        const { id, right } = tomorrow;
        tomorrow = undefined;
        emit({ type: 'blink' });
        const { because, wrong, line } = news[id];
        if (right) {
            game.solved.push(id);
            game.heard = false;
            game.set = undefined;
            reasons.show({ right, text: because, line });
            emit({ type: 'help' });
            if (!nextNews(game)) {
                game.stage = 'end';
                Object.assign(ba, PEOPLE.baFront);
            }
        } else {
            const missed = (game.missed[id] ?? 0) + 1;
            game.missed[id] = missed;
            game.set = undefined;
            reasons.show({ right, text: wrong });
        }
        keep();
    }

    const walk = createWalker<Near>(map, emit, {
        at: START,
        targets,
        act,
        solids: () => (hook ? [] : bodies([ba, thu, khang, guest, ...others])),
    });
    walk.you.face = START.face;

    /** Everybody who walks by themselves. */
    function people(dt: number) {
        const { you } = walk;
        const goes = (who: Person, to: Spot & { face: number }, quick = 2) => {
            if (walkTo(who, to, quick, dt)) {
                stand(who, dt);
                turnTo(who, to.face, 6, dt);
            }
        };
        if (!hook) goes(thu, PEOPLE.thu);
        const baTo = helped('box')
            ? PEOPLE.baFront
            : helped('apples')
              ? PEOPLE.baBox
              : PEOPLE.ba;
        goes(ba, baTo);
        goes(guest, helped('bus') ? PEOPLE.queue : PEOPLE.guest);
        if (!nextHelp(game) && khangAt < KHANG_WAY.length) {
            if (walkTo(khang, KHANG_WAY[khangAt], 4.4, dt)) khangAt++;
        } else {
            stand(khang, dt);
            if (khangAt >= KHANG_WAY.length && !hook)
                turnTo(
                    khang,
                    Math.atan2(you.x - khang.x, you.z - khang.z),
                    5,
                    dt,
                );
        }
        // Nobody waits for the cart for ever: it stops where it is nearly too late.
        const wants = helped('apples') ? 0 : asking === 'apples' ? TIPPED : 0.2;
        tip += (wants - tip) * (1 - Math.exp(-dt * (wants ? 0.5 : 9)));
    }

    return {
        walk,
        game,
        map,
        people: { ba, thu, khang, guest, others },
        get tip() {
            return tip;
        },
        /** Apples on the ground. */
        get lost() {
            return lost;
        },
        get asking() {
            return asking;
        },
        get ready() {
            return ready && !!asking;
        },
        get turning() {
            return turning;
        },
        get carries() {
            return carries;
        },
        get tomorrow() {
            return tomorrow;
        },
        get reason() {
            return reasons.now;
        },
        get hook() {
            return hook;
        },
        /** The news that is on now, when you have heard it. */
        get card(): NewsId | undefined {
            return game.stage === 'news' && game.heard && !tomorrow
                ? nextNews(game)
                : undefined;
        },
        /** Seconds to the bell, while they count. */
        get left() {
            return counts(game) && timed && !tomorrow ? game.left : undefined;
        },
        /** How far the hand is pulled, from 0 to 1. */
        get pulled() {
            return pulled / PULL;
        },
        answer(pieces: readonly string[]) {
            if (!asking || !ready) return;
            const id = asking;
            const puzzle = puzzles[id];
            const { right, why, reply } = judge(puzzle, pieces);
            if (!right) {
                const missed = (game.missed[id] ?? 0) + 1;
                game.missed[id] = missed;
                reasons.show({ right, text: why });
                if (id === 'apples') {
                    lost = Math.min(6, lost + 2);
                    emit({ type: 'effect', name: 'drop', at: CART });
                }
                if (missed >= HELP_AFTER)
                    emit({ type: 'help', page: puzzle.page });
                // You may try again while they answer.
                teller.say([reply!]);
                keep();
                return;
            }
            const line = {
                who: 'bu' as const,
                en: sentence(puzzle, pieces),
                vi: puzzle.meaning,
            };
            ready = false;
            reasons.show({ right, text: why, line });
            emit({ type: 'help' });
            emit({
                type: 'built',
                text: line.en,
                misses: game.missed[id] ?? 0,
            });
            teller.say(id === 'thu' ? [line, said.thu] : [line], () => {
                asking = undefined;
                game.helped.push(id);
                if (id === 'box') carries = 'box';
                keep();
            });
        },
        /** One step of the hands at the bus stop. */
        turn(way: 1 | -1) {
            if (!turning) return;
            const at = TIMES.indexOf(game.board as (typeof TIMES)[number]);
            const next =
                TIMES[Math.max(0, Math.min(TIMES.length - 1, at + way))];
            if (next === game.board) return;
            game.board = next;
            emit({ type: 'effect', name: 'tick', at: BOARD });
            change();
        },
        /** This is the time you want there. */
        setBoard() {
            if (!turning) return;
            turning = false;
            game.set = game.board;
            keep();
        },
        skip() {
            if (tomorrow && tomorrow.time > SKIP) comeBack();
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            game.time += time;
            teller.step(time);
            reasons.step(time);
            people(time);
            if (tomorrow) {
                tomorrow.time += time;
                walk.wait(dt);
                if (keys.use && tomorrow.time > SKIP) comeBack();
                else if (tomorrow.time > LASTS) comeBack();
                return;
            }
            const still =
                !!asking ||
                turning ||
                hook ||
                (teller.waits && game.stage !== 'news');
            walk.step(
                still ? STILL : keys,
                dt,
                carries === undefined ? 1 : 0.8,
            );
            if (walk.near?.kind === 'clock' && keys.hold && !still) {
                pulled += time;
                if (pulled >= PULL) seeTomorrow();
            } else pulled = Math.max(0, pulled - time * 3);
            if (counts(game) && timed && !turning && !hook) {
                game.left -= time;
                if (game.left <= 0) {
                    game.left = TIME.more;
                    game.bells++;
                    emit({ type: 'effect', name: 'bell', at: SPEAKER });
                    const id = nextNews(game)!;
                    teller.say([said.bell], () => {
                        if (game.stage !== 'news' || !game.heard) return;
                        teller.say([news[id].line], undefined, VOICE);
                    });
                    keep();
                }
            }
            if (asking) stepBeside(walk.you, helpAt[asking], time);
            else if (teller.waits && game.stage !== 'news' && !hook)
                stepBeside(walk.you, game.stage === 'end' ? ba : khang, time);
            walk.look();
        },
        get goal() {
            const { stage, heard, set } = game;
            if (stage === 'done') return;
            if (tomorrow)
                return news[tomorrow.id].sees[
                    tomorrow.right ? 'right' : 'wrong'
                ];
            if (hook) return goals.hook;
            if (stage === 'end') return goals.bread;
            if (stage === 'help') {
                if (carries === 'box') return goals.carry;
                return nextHelp(game)
                    ? goals.help(game.helped.length)
                    : goals.talk;
            }
            const id = nextNews(game);
            if (!id || !heard) return goals.listen(game.solved.length);
            return set === undefined ? news[id].goal : goals.clock;
        },
        get quest() {
            const id = game.stage === 'help' ? nextHelp(game) : undefined;
            return id && carries !== 'box' ? goals.who[id] : quest;
        },
        get mark(): Point | undefined {
            const { stage, heard, set } = game;
            if (asking || tomorrow || turning || hook || stage === 'done')
                return;
            if (stage === 'end') return { x: ba.x, z: ba.z, y: 2 };
            if (stage === 'help') {
                if (carries === 'box') return { ...SHELF, y: 1.7 };
                const id = nextHelp(game);
                return id ? helpAt[id] : { x: khang.x, z: khang.z, y: 2 };
            }
            const id = nextNews(game);
            if (!id) return;
            if (!heard) return { ...SPEAKER, y: 3.7 };
            if (typeof carries === 'number') return { ...FRONT, y: 1.4 };
            if (set !== undefined) return { ...HAND, y: 3.3 };
            // Which of them is the puzzle: the arrow shows only the first place that has one.
            if (id === 'bus') return { ...BOARD, y: 2.3 };
            if (id === 'bread') return { ...TABLE, y: 1.7 };
        },
        get busy() {
            return !!asking || !!tomorrow || turning || hook;
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return (
                game.stage === 'help' && !game.helped.length && game.time === 0
            );
        },
        get shot(): Shot | undefined {
            if (tomorrow) {
                const { id } = tomorrow;
                if (id === 'wind')
                    return lookFrom({ x: 23.4, y: 1.4, z: -3.2 }, 15.5);
                if (id === 'bus')
                    return lookFrom({ x: 38, y: 0.8, z: 6.2 }, 12.5);
                return lookFrom({ x: 27.2, y: 0.9, z: -4.4 }, 11.5);
            }
            if (hook || game.stage === 'done')
                return lookFrom({ x: 15, y: 1.5, z: -0.4 }, 8.6, 0.55);
            if (asking) return { talk: helpAt[asking] };
            if (turning) return { talk: BOARD };
            if (teller.waits && game.stage === 'help') return { talk: khang };
            // All three signs in one picture
            if (game.heard && nextNews(game) === 'wind') return { zoom: 1.5 };
        },
        get pose() {
            if (carries === undefined) return;
            const { x, z, face } = walk.you;
            return { shows: { x: x + Math.sin(face), z: z + Math.cos(face) } };
        },
        get sky() {
            return tomorrow ? { mood: MOODS.morning } : undefined;
        },
        get tune() {
            if (tomorrow) return 'tomorrow';
            return counts(game) ? 'hurry' : 'square';
        },
        talks: teller.talks,
        timed(on: boolean) {
            timed = on;
        },
        nudge() {
            return undefined;
        },
        hidesMeaning: (line: { en: string }) =>
            (line.en === said.hook.en && game.stage !== 'done') ||
            NEWS.some(
                (id) =>
                    news[id].line.en === line.en && !game.solved.includes(id),
            ),
        things: () =>
            SHOPS.map((id) => ({ ...signOf(id), size: 0.9 })).concat({
                ...VOICE,
                size: 0.6,
            }),
        save: () => store.save(game),
        probe: () => ({
            stage: game.stage,
            helped: game.helped,
            solved: game.solved,
            heard: game.heard,
            set: game.set,
            left: game.left,
            asking,
            ready,
            tomorrow,
            carries,
            board: clockOf(game.board),
            talking: teller.on,
        }),
    } satisfies Run & Record<string, unknown>;
}
export type SquareRun = ReturnType<typeof createRun>;
export type { Event };
