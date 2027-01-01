/** The boss, frame by frame: same or not, words for words, three labels, the last one, and a thank you. */
import type { Input } from '@/features/town/engine/player';
import type { Exercise } from '../../../data/lesson';
import type { Line } from '../../../data/types';
import type { Run, Target } from '../../../street/chapter';
import { lookAt, person } from '../../../street/engine/person';
import { createWalker } from '../../../street/engine/walker';
import { away } from '../../../street/logic/spot';
import { t } from '../kit/ask';
import { createDesk, SECONDS, type DeskEvent } from '../kit/desk';
import type { Mood } from '../kit/reword';
import {
    asks,
    briefs,
    hitWhy,
    lateWhy,
    nudges,
    order,
    pairs,
    practice,
    promise,
    quest,
    said,
    sheets,
    swaps,
    type Lane,
    type Round,
    type SheetId,
} from './data';
import { createLanes } from './lanes';
import { BEGIN, CROWD, DAWN, FLIGHTS, map, MOUTH, YOU_Z } from './map';
import * as rules from './state';

export type Event = DeskEvent | { type: 'hit' } | { type: 'print' };
export type BossRun = ReturnType<typeof createRun>;
type Near = Target &
    ({ kind: 'sheet'; id: SheetId } | { kind: 'mouth'; id?: undefined });

/** Seconds for a pair, for three boxes, and between two boxes in the third round. */
export const PAIR = 12;
export const TRIO = { first: 15, later: 10, calm: 24 };
export const EVERY = 6;
/** How long it is beside itself after you were right. */
const SHOCK = 3;
/** So near you read a label that flies. */
const READ = 2.5;
export type Ending = 'prints' | 'thanks' | 'ticket' | 'radio';
const SKY = { mood: DAWN };

/** What is right in an exercise of a lesson. */
export function isRight(task: Exercise, given: readonly string[]): boolean {
    if (task.type === 'choice') return given[0] === task.options[task.answer];
    if (task.type === 'match') return task.answers.includes(given[0]);
    if (task.type === 'gap') return task.accept.includes(given[0]);
    if (task.type === 'tiles')
        return [task.answer, ...(task.also ?? [])].some(
            (each) => each.join('|') === given.join('|'),
        );
    return false;
}

export function createRun(
    start: rules.State,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    let game: rules.State = { ...start, missed: { ...start.missed } };
    const desk = createDesk(emit, game.missed);
    /** Round 1: what is left for this pair. Nothing: no hurry. */
    let pair: number | undefined;
    /** One box on the way, in the middle of a pair. */
    let sent = true;
    /** Round 2: three boxes come, and this is left. */
    let trio: { left: number; total: number } | undefined;
    let shock = 0;
    let timed = true;
    /** Round 4: what you carry. */
    let held: SheetId | undefined;
    let burns: { id: SheetId; time: number } | undefined;
    let ending: Ending | undefined;
    let clock = 0;
    const crowd = {
        cuc: person(CROWD.cuc),
        thoa: person(CROWD.thoa),
        vinh: person(CROWD.vinh),
        bolt: person(CROWD.bolt),
    };

    function change(to: Partial<rules.State>) {
        game = { ...game, ...to };
        emit({ type: 'mission' });
        emit({ type: 'desk' });
    }
    const effect = (name: string, at: { x: number; z: number } = walk.you) =>
        emit({ type: 'effect', name, at });
    /** On a belt, not on your feet. */
    const rides = () =>
        game.stage === 'fight' && (game.round < 4 || game.packed !== undefined);

    const lanes = createLanes(
        {
            hit() {
                effect('shield');
                emit({ type: 'hit' });
                lose(hitWhy);
            },
            hops: () => effect('whoosh'),
            comes: () => effect('lights'),
        },
        random,
    );
    const spotOf = (id: SheetId) => {
        const { x, z } = FLIGHTS[id];
        const i = sheets.findIndex((each) => each.id === id);
        const a = clock * 0.55 + i * 2.1;
        return { x: x + Math.sin(a) * 1.1, z: z + Math.cos(a) * 0.8 };
    };
    /** It hangs still while you read it. */
    const stopped: Partial<Record<SheetId, { x: number; z: number }>> = {};
    const sheetAt = (id: SheetId) => stopped[id] ?? spotOf(id);

    const walk = createWalker<Near>(map, emit, {
        at: BEGIN,
        *targets() {
            if (desk.busy || desk.cued || burns || ending) return;
            if (game.round !== 4 || game.stage !== 'fight' || !game.read)
                return;
            if (game.n > 0 || game.packed !== undefined) return;
            for (const { id } of sheets)
                if (!game.burnt.includes(id) && id !== held)
                    yield {
                        kind: 'sheet',
                        id,
                        ...sheetAt(id),
                        y: 1.9,
                        tells: true,
                        word: held
                            ? t('Take this one', 'Đổi lấy tờ này')
                            : t('Catch it', 'Bắt lấy'),
                    };
            if (held)
                yield {
                    kind: 'mouth',
                    ...MOUTH,
                    y: 1.9,
                    tells: true,
                    word: t('Stick it on the machine', 'Dán vào máy'),
                };
        },
        act(near) {
            if (desk.busy || desk.cued || burns) return;
            if (near.kind === 'mouth') return stick();
            held = near.id as SheetId;
            effect('rustle');
            emit({ type: 'desk' });
        },
    });
    const { you } = walk;
    you.face = Math.PI;

    /* Shields */

    /** Says why, and takes a shield. Without any you are packed as soon as you have read it. */
    function lose(why: string) {
        change(rules.hurt(game));
        if (game.packed === undefined) {
            // At the side: a box costs no time to think
            if (desk.verdict?.why !== why)
                desk.judge(false, why, {
                    face: { who: 'reword', pose: 'smirk' },
                });
            return;
        }
        pair = undefined;
        trio = undefined;
        desk.close();
        desk.judge(false, why, {
            face: { who: 'reword', pose: 'smirk' },
            waits: true,
            then: pack,
        });
    }
    function wrong(
        why: string,
        text: { en: string; vi: string } | undefined,
        then: () => void,
    ) {
        const next = rules.hurt(game);
        effect('shield');
        emit({ type: 'hit' });
        change(next);
        desk.judge(false, why, {
            text,
            face: { who: 'reword', pose: 'smirk' },
            waits: true,
            then: () => {
                if (next.packed === undefined) then();
                else pack();
            },
        });
    }
    function right(
        why: string,
        text: { en: string; vi: string } | undefined,
        then: () => void,
    ) {
        shock = SHOCK;
        effect('clank');
        desk.judge(true, why, {
            text,
            face: { who: 'reword', pose: 'confused' },
            waits: true,
            then,
        });
    }
    function pack() {
        lanes.rain();
        lanes.middle();
        held = undefined;
        effect('burst');
        desk.say([said.packed]);
        emit({ type: 'desk' });
    }
    /** An answer to one of the three questions in the box. */
    function drill(given: readonly string[]) {
        if (game.packed === undefined || desk.reads) return;
        const task = practice[game.round][game.packed];
        const ok = isRight(task, given);
        desk.judge(ok, task.why, {
            text: { en: given.join(' '), vi: '' },
            waits: ok,
            then: () => {
                const packed = game.packed! + 1;
                if (packed < practice[game.round].length)
                    return change({ packed });
                effect('pop');
                change(rules.unpack(game));
                open();
            },
        });
    }

    /* The rounds */

    /** Shows what this round is about, then starts it. */
    function open() {
        desk.show(briefs[game.round], go);
    }
    function go() {
        lanes.rain();
        const { round, n } = game;
        if (round === 1) {
            if (n >= pairs.length) return advance();
            lanes.middle();
            // The first one takes as long as you like
            pair = n && timed ? PAIR : undefined;
            sent = n === 0;
        } else if (round === 2) {
            if (n >= swaps.length) return advance();
            const total = timed ? (n ? TRIO.later : TRIO.first) : TRIO.calm;
            trio = { left: total, total };
            effect('print');
        } else if (round === 3) {
            if (n >= asks.length) return advance();
            write();
        } else if (!game.read) walk.put({ x: 0, z: 3.4 }, Math.PI);
        emit({ type: 'desk' });
    }
    function advance() {
        effect('fanfare');
        pair = undefined;
        trio = undefined;
        lanes.rain();
        change({ round: (game.round + 1) as Round, n: 0 });
        open();
    }
    const next = () => {
        change({ n: game.n + 1 });
        go();
    };

    function decide() {
        const { one, two, same, why } = pairs[game.n];
        const { lane } = lanes;
        pair = undefined;
        lanes.rain();
        const text = {
            en: `${one.en} ${same ? '=' : '≠'} ${two.en}`,
            vi: `${one.vi} ${same ? '=' : '≠'} ${two.vi}`,
        };
        if (lane !== 1 && (lane === 0) === same) return right(why, text, next);
        game.missed[`pair-${game.n}`] = 1;
        wrong(
            lane === 1 ? `Hết giờ mà chưa chọn băng nào. ${why}` : why,
            text,
            next,
        );
    }
    function arrive() {
        const { label, vi, boxes, answer, why } = swaps[game.n];
        trio = undefined;
        effect('bump');
        const text = {
            en: `${label.join('')} → ${label[0]}${boxes[answer]}${label[2]}`,
            vi,
        };
        if (lanes.lane === answer) return right(why, text, next);
        game.missed[`swap-${game.n}`] = 1;
        wrong(why, text, next);
    }
    function write() {
        const ask = asks[game.n];
        desk.say([ask.says]);
        lanes.rain(EVERY, EVERY + 1.5);
        desk.open(
            ask,
            () => {
                shock = SHOCK;
                next();
            },
            {
                seconds: SECONDS,
                wrong: () => {
                    // The reason is there already; this is only the shield
                    const why = desk.verdict!.why;
                    effect('shield');
                    emit({ type: 'hit' });
                    lose(why);
                },
                late: () => {
                    effect('shield');
                    lose(lateWhy);
                },
            },
        );
    }

    /* The last label */

    function stick() {
        const sheet = sheets.find(({ id }) => id === held)!;
        if (sheet.right) {
            effect('print', MOUTH);
            right(sheet.why, { en: sheet.en, vi: sheet.vi }, () => {
                change({ n: 1 });
                swear();
            });
            return;
        }
        burns = { id: sheet.id, time: 0 };
        effect('steam', MOUTH);
        game.missed[`sheet-${sheet.id}`] = 1;
        emit({ type: 'desk' });
    }
    function burn(dt: number) {
        if (!burns) return;
        burns.time += dt;
        if (burns.time < 1.6) return;
        const sheet = sheets.find(({ id }) => id === burns!.id)!;
        burns = undefined;
        held = undefined;
        game = { ...game, burnt: [...game.burnt, sheet.id] };
        wrong(sheet.why, { en: sheet.en, vi: sheet.vi }, () =>
            emit({ type: 'desk' }),
        );
    }
    /** One more sentence, and it costs nothing. */
    function swear() {
        desk.open(promise, () => {
            change({ stage: 'end' });
            close();
        });
    }

    /* Thank you */

    function close() {
        ending = 'prints';
        held = undefined;
        walk.put({ x: 0.6, z: 1.6 }, Math.PI);
        effect('print');
        emit({ type: 'print' });
        emit({ type: 'desk' });
        desk.after(() => {
            ending = 'thanks';
            effect('honk');
            desk.say([said.thanks, said.thanked]);
            emit({ type: 'desk' });
            desk.after(() => {
                ending = 'ticket';
                effect('drop');
                desk.say([said.left, said.same]);
                emit({ type: 'desk' });
                desk.after(() => {
                    ending = 'radio';
                    effect('ding');
                    const { x, z } = crowd.bolt;
                    // Out of the box next to him
                    desk.say([said.radio], { x: x + 0.75, y: 1.2, z: z + 0.5 });
                    emit({ type: 'desk' });
                    desk.after(() => {
                        change({ stage: 'done' });
                        emit({ type: 'over' });
                    }, 3);
                }, 2);
            }, 1);
        }, 4);
    }

    /* Where you go on: always at the start of what you were doing */
    if (game.stage === 'end') close();
    else if (game.stage === 'fight' && game.packed === undefined) {
        if (game.round === 4 && game.n) swear();
        else if (!(game.round === 4 && game.read)) open();
    }

    return {
        walk,
        you,
        desk,
        lanes,
        crowd,
        get game() {
            return game;
        },
        get round() {
            return game.round;
        },
        /** The three questions in the box. */
        get drillTask() {
            return game.packed === undefined || desk.reads
                ? undefined
                : practice[game.round][game.packed];
        },
        drill,
        get packed() {
            return game.packed !== undefined && !desk.verdict?.waits;
        },
        /** The pair on the screen, and how much time is left of it. */
        get pair() {
            if (game.round !== 1 || desk.reads || game.packed !== undefined)
                return;
            return pairs[game.n];
        },
        get pairLeft() {
            return pair === undefined ? undefined : pair / PAIR;
        },
        get swap() {
            return trio && !desk.reads ? swaps[game.n] : undefined;
        },
        /** From 0, out of the mouth, to 1, where you are. */
        get trio() {
            return trio && 1 - trio.left / trio.total;
        },
        get held() {
            return held;
        },
        get burns() {
            return burns;
        },
        sheetAt,
        /** The label that you read: the one you hold, or the one next to you. */
        get reading(): SheetId | undefined {
            if (
                game.round !== 4 ||
                !game.read ||
                game.n ||
                desk.busy ||
                game.packed !== undefined
            )
                return;
            const near = sheets
                .filter(({ id }) => id !== held && !game.burnt.includes(id))
                .map(({ id }) => ({ id, far: away(you, sheetAt(id)) }))
                .filter(({ far }) => far < READ)
                .toSorted((a, b) => a.far - b.far)[0];
            return near?.id ?? held;
        },
        /** You have read the order: let them fly. */
        fly() {
            if (game.round !== 4 || game.read || desk.busy) return;
            effect('flutter');
            change({ read: true });
        },
        get ending() {
            return ending;
        },
        get mood(): Mood {
            if (ending || game.stage === 'done') return 'happy';
            if (desk.verdict?.right || shock > 0) return 'confused';
            return game.round === 4 && game.n ? 'confused' : 'smirk';
        },
        timed(on: boolean) {
            timed = on;
            desk.timed(on);
            lanes.slow(!on);
            if (!on) pair = undefined;
        },
        talks: (on: boolean) => desk.talk(on),
        step(keys: Input, dt: number) {
            const time = Math.min(dt, 0.05);
            clock += time;
            shock = Math.max(0, shock - time);
            if (game.stage !== 'done') game.time += time;
            if (rides()) {
                const still = desk.reads || game.packed !== undefined;
                walk.step(
                    {
                        ...keys,
                        x: 0,
                        z: 0,
                        use: false,
                        jump: keys.jump && !still,
                    },
                    dt,
                );
                const before = lanes.x;
                lanes.step(keys, you.air, time, still);
                const went = Math.abs(lanes.x - before);
                you.x = lanes.x;
                you.z = YOU_Z;
                you.face = lanes.dizzy
                    ? you.face + 12 * time
                    : Math.PI +
                      Math.max(-0.8, Math.min(0.8, (before - lanes.x) * 6));
                you.stride += went * 6;
                you.pace = Math.min(1, went / time / 3);
                if (!still) {
                    if (pair !== undefined) {
                        pair -= time;
                        if (!sent && pair < PAIR - 4.5) {
                            sent = true;
                            lanes.send();
                        }
                        if (pair <= 0) decide();
                    }
                    if (
                        game.round === 1 &&
                        keys.use &&
                        lanes.lane !== 1 &&
                        !desk.reads
                    )
                        decide();
                    if (trio) {
                        trio.left -= time;
                        if (trio.left <= 0) arrive();
                    }
                }
            } else {
                const still =
                    desk.busy || desk.cued || !!ending || !!burns || !game.read;
                walk.step(
                    still
                        ? { ...keys, x: 0, z: 0, jump: false, use: false }
                        : keys,
                    dt,
                );
                for (const { id } of sheets) {
                    const near = away(you, sheetAt(id)) < READ;
                    if (near) stopped[id] ??= spotOf(id);
                    else delete stopped[id];
                }
                burn(time);
            }
            if (ending)
                for (const each of Object.values(crowd))
                    lookAt(each, { x: 0, z: -5 }, time, Math.PI);
            desk.step(time);
            walk.look();
        },
        get goal() {
            const { round, n, stage, read, packed } = game;
            if (stage === 'done') return;
            if (stage === 'end') return t('Six o’clock!', 'Sáu giờ rồi!');
            if (packed !== undefined)
                return t(
                    `Get out of the box · ${packed}/3`,
                    `Trả lời ba câu để ra khỏi hộp · ${packed}/3`,
                );
            if (round === 1)
                return t(
                    `The same idea, or not? · ${Math.min(4, n + 1)}/4`,
                    `Hai câu cùng ý hay khác ý? · ${Math.min(4, n + 1)}/4`,
                );
            if (round === 2)
                return t(
                    `Which box means the same? · ${Math.min(3, n + 1)}/3`,
                    `Thùng nào cùng nghĩa? · ${Math.min(3, n + 1)}/3`,
                );
            if (round === 3)
                return t(
                    `Put the label together · ${Math.min(3, n + 1)}/3`,
                    `Ghép lại nhãn · ${Math.min(3, n + 1)}/3`,
                );
            if (n)
                return t(
                    'Tell Reword what will happen',
                    'Nói cho Máy Đổi Lời biết chuyện sắp tới',
                );
            return read
                ? t(
                      'Catch the label that keeps the whole order',
                      'Bắt tờ nhãn giữ đúng ý cả đoạn',
                  )
                : t('Read the order of the school', 'Đọc đơn hàng của trường');
        },
        quest,
        get mark() {
            if (desk.busy || ending || burns) return;
            if (game.round === 4 && held) return { ...MOUTH, y: 2.2 };
        },
        get busy() {
            return (
                desk.busy ||
                desk.cued ||
                !!ending ||
                game.packed !== undefined ||
                rides() ||
                !game.read
            );
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.round === 1 && !game.n && !game.losses;
        },
        get shot(): Run['shot'] {
            if (ending)
                return {
                    still:
                        ending === 'radio'
                            ? {
                                  from: { x: -3.6, y: 3, z: 5.4 },
                                  at: { x: -3.9, y: 1.3, z: 0 },
                              }
                            : {
                                  from: { x: 0.6, y: 5, z: 11.4 },
                                  at: { x: 0, y: 2.3, z: -3 },
                              },
                };
            if (game.packed !== undefined && !desk.reads)
                return {
                    still: {
                        from: { x: -2.2, y: 3.4, z: 10.6 },
                        at: { x: 2, y: 1, z: 3.4 },
                    },
                };
            if (rides() && game.round === 3)
                // Over the pieces, so you see yourself and the lamps
                return {
                    still: {
                        from: { x: 0, y: 8.6, z: 15.6 },
                        at: { x: 0, y: -0.5, z: 1.2 },
                    },
                };
            if (rides())
                return {
                    still: {
                        from: { x: 0, y: 7.4, z: 15.4 },
                        at: { x: 0, y: 1.7, z: -0.6 },
                    },
                };
            return {
                still: {
                    from: { x: 0, y: 10.4, z: 15.4 },
                    at: { x: 0, y: 1.5, z: 0.4 },
                },
            };
        },
        get pose() {
            return held && !burns ? { shows: { x: 0, z: 12 } } : {};
        },
        get sky() {
            return ending || game.stage === 'done' ? SKY : undefined;
        },
        get tune() {
            if (ending || game.stage === 'done') return 'dawn';
            return desk.brief || game.packed !== undefined
                ? undefined
                : 'grand';
        },
        nudge(): Line | undefined {
            return game.packed === undefined ? nudges[game.round] : undefined;
        },
        hidesMeaning: (line: Line) =>
            line.en === said.radio.en ||
            asks.some(({ says }) => says.en === line.en),
        save: () => rules.store.save(game),
        probe: () => ({
            game,
            lane: lanes.lane,
            boxes: lanes.boxes,
            pair,
            trio,
            held,
            burns,
            ending,
            ask: desk.ask?.id,
            reads: desk.reads,
            cued: desk.cued,
            sheets: Object.fromEntries(
                sheets.map(({ id }) => [id, sheetAt(id)]),
            ),
        }),
        order,
    };
}
/** The lane of a sign: = on the left, ≠ on the right. */
export const SIGNS: readonly { lane: Lane; same: boolean }[] = [
    { lane: 0, same: true },
    { lane: 2, same: false },
];
