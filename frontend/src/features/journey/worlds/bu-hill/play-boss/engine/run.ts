/** The boss: two rounds with the lid of a pot, three roofs, and the first real sentence. */
import type { Input } from '@/features/town/engine/player';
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
    type FolkId,
    type WithFolk,
} from '../../place/folk';
import { createNotes } from '../../place/notes';
import {
    DIM,
    DINNER,
    FOCUS,
    gateOf,
    map,
    people,
    ROOFS,
    spots,
    START,
    STEP,
    TALK,
    TERRACE,
    THRONE,
    YARD_H,
} from '../data/map';
import {
    asks,
    book,
    drills,
    frees,
    roofs,
    said,
    surpriseOf,
    tricks,
    written,
    type Roof,
    type SceneId,
    type SpotId,
} from '../data/talk';
import {
    isFight,
    LIDS,
    past,
    roundOf,
    shuffled,
    STAGES,
    store,
    TURNS,
    WAIT,
    type Saved,
    type Stage,
} from '../logic/game';
import { createSeeds, levelOf } from './seeds';

export type Event =
    | StreetEvent
    | { type: 'hud' }
    | { type: 'asked' }
    | { type: 'answered'; right: boolean }
    | { type: 'chosen'; right: boolean }
    /** A lid is gone. */
    | { type: 'hit' }
    /** A page flies out of the book. */
    | { type: 'page' }
    | { type: 'lost' }
    | { type: 'found'; right: boolean };
type Near = Target & { kind: 'spot'; id: SpotId };
/** What is going on inside a round. */
export type Phase =
    | 'opening'
    | 'rules'
    | 'look'
    | 'ask'
    | 'talk'
    | 'rain'
    | 'lost'
    | 'drill'
    | 'none';
/** One of a few sentences to say. */
export type Pick = {
    key: string;
    title: Text;
    why: Text;
    question?: { en: string };
    options: readonly { id: string; text: Text }[];
};
const FOLKS: readonly FolkId[] = ['sau', 'minh', 'linh', 'binh'];
const both = (vi: string, en = vi): Text => ({ en, vi });

/** The reason without the sentence in front of it: that one stands there already. */
function bare({ en, vi }: Text, said: string): Text {
    const text = vi
        .replace(`“${said}” `, '')
        .replace(`“${said.slice(0, -1)}” `, '');
    return { en, vi: text };
}

export function createRun(
    game: Saved,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    const notes = createNotes(() => emit({ type: 'hud' }));
    const folks = {} as Record<FolkId, Folk>;
    for (const id of FOLKS) folks[id] = folk(people[id], YARD_H);
    const say = (...lines: readonly Line[]) => emit({ type: 'say', lines });
    const cue = createCue((line) => say(line));
    const asker = createAsker(asks, game.missed as never);
    let phase: Phase = 'none';
    let scene: SceneId | undefined;
    let waited = 0;
    let timed = true;
    let round = 0;
    /** How often it has rained in this round. */
    let rains = 0;
    /** The lid is up, and Kiki is big with pride, for a moment. */
    let guards = 0;
    let puffs = 0;
    /** Seconds since the last page flew away, and how many are gone. */
    let page = 9;
    /** On the tiles after a wrong guess. */
    let slips = 0;
    /** Kiki in the air, from one place to the next. */
    let flight:
        | {
              from: Point;
              to: Point;
              time: number;
              long: number;
              round?: boolean;
              then?: () => void;
          }
        | undefined;
    let out = false;
    let curtain = 0;
    let shows: 'box' | 'ticket' | 'clock' | undefined;
    let sits = false;

    const roofNow = (): Roof | undefined =>
        roofs.find(({ id }) => id === game.stage);
    const walk = createWalker<Near>(map, emit, {
        at: map.place.spawn,
        solids: () => [
            ...(isFight(game.stage) ? [gateOf(TERRACE.x1)] : []),
            ...(past(game, 'roof1') ? [] : [gateOf(ROOFS[0].x1)]),
            ...(past(game, 'roof2') ? [] : [gateOf(ROOFS[1].x1)]),
            ...(game.stage === 'teach' || game.stage === 'try'
                ? [bodyOf(TALK.kiki, 0.3)]
                : []),
        ],
        *targets() {
            const roof = roofNow();
            if (!roof || cue.busy || flight || slips > 0) return;
            for (const { id } of roof.spots)
                yield {
                    kind: 'spot',
                    id,
                    ...spots[id],
                    over: 1.1,
                    tells: true,
                    word: { en: 'Look here', vi: 'Tìm ở đây' },
                };
        },
        act: ({ id }) => search(id),
    });
    const { you } = walk;
    const seeds = createSeeds(
        random,
        () => lose('seed'),
        (at) => emit({ type: 'effect', name: 'drop', at }),
    );

    const hud = () => emit({ type: 'hud' });
    function enter(stage: Stage) {
        game.stage = stage;
        emit({ type: 'mission' });
        hud();
    }
    function go(to: Phase) {
        phase = to;
        hud();
    }

    /* A round with lids */
    function rules() {
        seeds.stop();
        rains = 0;
        scene = undefined;
        walk.put(START, START.face);
        go('rules');
    }
    /** You have read what the round wants. */
    function begin() {
        if (phase !== 'rules') return;
        go('talk');
        next();
    }
    function next() {
        const { stage } = game;
        if (stage === 'r1') {
            const id = game.queue[0];
            if (!id) return win();
            scene = id;
            go('look');
            walk.put(START, START.face);
            cue.play(1.1, surpriseOf(id).question, 0, listen);
        } else if (stage === 'r2') {
            if (game.turn >= TURNS) return win();
            walk.put(START, START.face);
            listen();
        }
    }
    function listen() {
        waited = 0;
        round += 1;
        go('ask');
    }
    function lose(how: 'seed' | 'answer') {
        if (phase === 'lost') return;
        game.lids -= 1;
        guards = 1.2;
        emit({ type: 'hit' });
        if (how === 'seed')
            notes.show({
                kind: 'note',
                head: both('Trúng hạt dưa', 'A seed hit you'),
                text: both(
                    'bóng tròn sẫm là chỗ hạt sắp rơi. Chạy ra ngoài bóng nhé.',
                    'a dark shadow is where a seed will fall. Run out of it.',
                ),
            });
        hud();
        if (game.lids > 0) return;
        seeds.stop();
        emit({ type: 'lost' });
        game.lost += 1;
        game.drill = 0;
        go('lost');
        cue.play(how === 'seed' ? 0.6 : 3.4, said.lost, 0.3, practice);
    }
    function win() {
        scene = undefined;
        seeds.stop();
        game.lids = LIDS;
        if (game.stage === 'r1') {
            enter('r2');
            return cue.play(0.8, rules);
        }
        phase = 'none';
        const box = THRONE;
        enter('roof1');
        emit({ type: 'effect', name: 'squawk', at: THRONE });
        notes.show({
            kind: 'note',
            head: both('Kiki bỏ chạy', 'Kiki runs away'),
            text: both(
                'nó ôm thùng của Bu trốn sang mái nhà bên phải. Đi qua tấm ván rồi nghe mọi người chỉ chỗ.',
                'it took the box to the roof on the right. Cross the plank and listen to your friends.',
            ),
        });
        flight = {
            from: box,
            to: { ...spots.tank, y: 0.4 },
            time: 0,
            long: 2.4,
            then: call,
        };
    }

    /* What you can say */
    const drillNow = () =>
        phase === 'drill' && isFight(game.stage)
            ? drills[game.stage][game.drill ?? 0]
            : undefined;
    function picks(): Pick | undefined {
        if (cue.busy) return undefined;
        const own = drillNow();
        if (own?.kind === 'choose')
            return {
                key: `drill ${game.stage} ${game.drill}`,
                title: both(
                    `Luyện lại ${(game.drill ?? 0) + 1}/3`,
                    `Practice ${(game.drill ?? 0) + 1}/3`,
                ),
                why: both(
                    'Ngồi nghỉ một chút với bà Sáu. Không tính giờ, không mất gì.',
                    'Sit down with Mrs. Sau for a moment. No clock, nothing to lose.',
                ),
                question: { en: own.prompt },
                options: own.options.map((en) => ({
                    id: en,
                    text: { en, vi: en },
                })),
            };
        if (phase === 'ask' && game.stage === 'r1' && scene) {
            const { question, look, replies } = surpriseOf(scene);
            return {
                key: `${scene} ${round}`,
                title: both('Đáp câu nào?', 'Which answer?'),
                why: look,
                question,
                options: replies,
            };
        }
        if (phase === 'ask' && game.stage === 'r2')
            return {
                key: `trick ${game.turn} ${round}`,
                title: both(
                    `Hỏi câu nào? ${game.turn + 1}/3`,
                    `Which question? ${game.turn + 1}/3`,
                ),
                why: both(
                    'Chọn câu mà không trang nào trong sách trả lời được.',
                    'Pick the one that no page of the book can answer.',
                ),
                options: tricks[game.turn].questions,
            };
        if (game.stage === 'try')
            return {
                key: 'try',
                title: both('Hỏi Kiki một câu', 'Ask Kiki something'),
                why: both(
                    'Câu nào cũng được. Lần này nó phải tự nghĩ câu trả lời.',
                    'Any of them is fine. This time it has to think for itself.',
                ),
                options: frees,
            };
        return undefined;
    }
    function choose(id: string) {
        const open = picks();
        if (!open) return;
        const option = open.options.find((each) => each.id === id);
        if (!option) return;
        if (phase === 'drill') return practised(id);
        if (game.stage === 'try') return free(id);
        const mine: Line = { who: 'bu', ...option.text };
        if (game.stage === 'r1') {
            const { replies, answer: right } = surpriseOf(scene!);
            return judge(
                right === id,
                mine,
                replies.find((each) => each.id === id)!.because,
                said.notMine,
            );
        }
        const { questions, stumbles } = tricks[game.turn];
        const own = questions.find((each) => each.id === id)!;
        judge(
            own.page === undefined,
            mine,
            own.because,
            own.page === undefined ? stumbles : book[own.page],
        );
    }
    function judge(right: boolean, mine: Line, because: Text, reply: Line) {
        emit({ type: 'chosen', right });
        notes.show({
            kind: right ? 'right' : 'wrong',
            quote: mine.en,
            text: bare(because, mine.en),
        });
        const key = game.stage === 'r1' ? scene! : tricks[game.turn].id;
        go('talk');
        if (right) {
            if (game.stage === 'r1') game.queue.shift();
            else game.turn += 1;
            emit({ type: 'mission' });
            const rain = game.stage === 'r1' && game.queue.length > 0;
            return cue.play(
                mine,
                () => {
                    page = 0;
                    emit({ type: 'page' });
                },
                reply,
                0.6,
                rain ? fall : next,
            );
        }
        game.missed[key] = (game.missed[key] ?? 0) + 1;
        // The same question comes back after the others.
        if (game.stage === 'r1') game.queue.push(game.queue.shift()!);
        const last = game.lids <= 1;
        if (last) return lose('answer');
        puffs = 3;
        cue.play(
            ...(game.stage === 'r2' ? [mine, reply] : [0.3]),
            () => lose('answer'),
            2.6,
            next,
        );
    }
    function late() {
        const key = scene!;
        game.missed[key] = (game.missed[key] ?? 0) + 1;
        game.queue.push(game.queue.shift()!);
        notes.show({
            kind: 'note',
            head: both('Hết 15 giây', 'Time is up'),
            text: both(
                'Kiki ném hạt dưa. Câu này lát nữa sẽ quay lại.',
                'Kiki throws seeds. This question will come back.',
            ),
        });
        go('talk');
        lose('answer');
        if (game.lids > 0) cue.play(2.6, next);
    }
    function fall() {
        scene = undefined;
        go('rain');
        seeds.start(levelOf(rains, game.lost));
        rains += 1;
    }

    /* After a loss */
    function practice() {
        game.drill ??= 0;
        walk.put(STEP.bu, STEP.bu.face);
        Object.assign(folks.sau, STEP.sau, { y: 0, seat: 0.34 });
        sits = true;
        scene = undefined;
        folks.sau.act = 'stand';
        emit({ type: 'mission' });
        drill();
    }
    function drill() {
        go('drill');
        if (drillNow()?.kind === 'build') {
            asker.open('feed', true);
            emit({ type: 'asked' });
        }
        hud();
    }
    function practised(said: string) {
        const own = drillNow();
        if (own?.kind !== 'choose') return;
        const right = own.answer === said;
        emit({ type: 'chosen', right });
        notes.show({
            kind: right ? 'right' : 'wrong',
            quote: said,
            text: both(own.why),
        });
        if (right) drilled();
        hud();
    }
    function drilled() {
        const n = (game.drill ?? 0) + 1;
        cue.play(3.4, () => {
            if (n < 3) {
                game.drill = n;
                emit({ type: 'mission' });
                return drill();
            }
            // Once more from the start of the same round
            game.drill = undefined;
            game.lids = LIDS;
            if (game.stage === 'r1') game.queue = shuffled(random);
            else game.turn = 0;
            sits = false;
            Object.assign(folks.sau, folk(people.sau, YARD_H), {
                seat: undefined,
            });
            notes.hide();
            emit({ type: 'mission' });
            rules();
        });
    }

    /* Three roofs */
    function call() {
        const roof = roofNow();
        if (roof) cue.play(0.2, roof.call, hud);
    }
    function search(id: SpotId) {
        const roof = roofNow()!;
        const right = roof.right === id;
        emit({ type: 'found', right });
        faceTo(you, spots[id]);
        if (!right) {
            game.missed[id] = (game.missed[id] ?? 0) + 1;
            slips = 1.6;
            emit({ type: 'effect', name: 'slip', at: you });
            notes.show({
                kind: 'wrong',
                text: both(roof.spots.find((each) => each.id === id)!.wrong!),
            });
            const at = { ...spots[roof.right], y: 0.3 };
            // Once around the roof, and back to where it was
            flight = {
                from: at,
                to: at,
                time: 0,
                long: 3,
                round: true,
                then: call,
            };
            return hud();
        }
        notes.show({ kind: 'right', text: both(roof.because) });
        emit({ type: 'effect', name: 'squawk', at: spots[id] });
        const from = { ...spots[id], y: 0.5 };
        const after = STAGES[STAGES.indexOf(game.stage) + 1];
        enter(after);
        const nextRoof = roofNow();
        if (nextRoof)
            flight = {
                from,
                to: { ...spots[nextRoof.right], y: 0.4 },
                time: 0,
                long: 2.8,
                then: call,
            };
        else flight = { from, to: TALK.kiki, time: 0, long: 1.6, then: teach };
    }

    /* The first real sentence */
    function teach() {
        walk.put(TALK.bu, TALK.bu.face);
        out = true;
        cue.play(0.5, said.empty, () => {
            asker.open('again', true);
            emit({ type: 'asked' });
            hud();
        });
    }
    function answer(pieces: readonly string[]) {
        const own = asker.now!;
        const result = asker.say(pieces);
        const text = own.id === 'again' ? written(result.said) : result.said;
        const { right, because } = result;
        emit({ type: 'answered', right });
        notes.show({
            kind: right ? 'right' : 'wrong',
            quote: text,
            text: because,
        });
        if (own.id === 'feed') {
            if (right) {
                asker.close();
                drilled();
            }
            hud();
            return { ...result, said: text, page: own.page };
        }
        if (!right) {
            // It says everything after you, also this.
            say(
                { who: 'kiki', en: text, vi: 'Kiki nhắc lại y câu vừa ghép.' },
                said.strange,
            );
        } else {
            asker.close();
            cue.play(
                { who: 'bu', en: text, vi: own.meaning },
                said.again,
                0.4,
                () => {
                    enter('try');
                },
            );
        }
        hud();
        return { ...result, said: text, page: own.page };
    }
    function free(id: string) {
        const own = frees.find((each) => each.id === id)!;
        const mine: Line = { who: 'bu', ...own.text };
        emit({ type: 'chosen', right: true });
        notes.hide();
        cue.play(
            mine,
            said.again,
            mine,
            own.reply,
            () => emit({ type: 'page' }),
            said.notYours,
            0.8,
            end,
        );
        hud();
    }

    /* Dinner, and a piece of a ticket */
    function end() {
        if (game.stage !== 'end') enter('end');
        curtain = 1.4;
        phase = 'none';
        out = false;
        notes.hide();
        walk.put(DINNER.bu, DINNER.bu.face);
        for (const id of FOLKS)
            Object.assign(folks[id], DINNER.folks[id], {
                y: 0,
                seat: undefined,
                act: 'stand',
            });
        cue.play(
            1.8,
            said.sorry,
            said.too,
            said.study,
            said.dinner,
            () => {
                shows = 'box';
                emit({ type: 'effect', name: 'search', at: DINNER.box });
            },
            0.8,
            () => {
                shows = 'ticket';
                hud();
            },
            said.photos,
            said.ticket,
            () => {
                shows = 'clock';
                hud();
            },
            said.clock,
            0.5,
            () => emit({ type: 'effect', name: 'whistle', at: you }),
            1.6,
            said.train,
            1.2,
            () => enter('done'),
        );
        hud();
    }

    // Everything as it was left
    if (isFight(game.stage)) {
        if (game.drill !== undefined) practice();
        else if (!game.began) {
            phase = 'opening';
            walk.put(START, START.face);
            cue.play(1, said.welcome, said.know, 0.4, () => {
                game.began = true;
                emit({ type: 'mission' });
                rules();
            });
        } else rules();
    } else if (roofNow()) {
        const i = roofs.indexOf(roofNow()!);
        walk.put(
            { x: i ? ROOFS[i - 1].x1 - 1 : TERRACE.x1 - 1.5, z: 0 },
            Math.PI / 2,
        );
        cue.play(1, call);
    } else if (game.stage === 'teach') teach();
    else if (game.stage === 'try') {
        walk.put(TALK.bu, TALK.bu.face);
        out = true;
    } else if (game.stage === 'end') end();
    else {
        walk.put(DINNER.bu, DINNER.bu.face);
        for (const id of FOLKS)
            Object.assign(folks[id], DINNER.folks[id], { y: 0 });
        shows = 'clock';
    }

    const run = {
        walk,
        game,
        folks: folks as WithFolk['folks'],
        asker: asker as unknown as ReturnType<typeof createAsker>,
        notes,
        seeds,
        begin,
        choose,
        answer,
        get phase() {
            return phase;
        },
        get scene() {
            return scene;
        },
        get pick() {
            return picks();
        },
        get roof() {
            return roofNow();
        },
        get limit() {
            return timed && phase === 'ask' && game.stage === 'r1' && !cue.busy
                ? WAIT - waited
                : undefined;
        },
        get page() {
            return page;
        },
        get curtain() {
            return curtain > 0;
        },
        get slips() {
            return slips;
        },
        get shows() {
            return shows;
        },
        get sits() {
            return sits;
        },
        get isDinner() {
            return game.stage === 'end' || game.stage === 'done';
        },
        /** Where Kiki is, how big, and what it does. Away while it hides. */
        get kiki():
            | (Point & {
                  face: number;
                  size: number;
                  flap: boolean;
                  crest: number;
                  tilt: number;
              })
            | undefined {
            const t = walk.clock;
            const still = { flap: false, crest: 0.5, tilt: 0 };
            if (run.isDinner)
                return { ...DINNER.kiki, size: 1.25, ...still, crest: 0.3 };
            if (flight) {
                const { from, to, time, long, round: around } = flight;
                const k = Math.min(1, time / long);
                const a = k * Math.PI * 2;
                const roof =
                    ROOFS[
                        Math.max(
                            0,
                            roofs.findIndex(({ id }) => id === game.stage),
                        )
                    ];
                const at = around
                    ? {
                          x:
                              from.x +
                              Math.sin(a) *
                                  3.4 *
                                  (from.x > (roof.x0 + roof.x1) / 2 ? -1 : 1),
                          z: from.z + (1 - Math.cos(a)) * 1.9,
                      }
                    : {
                          x: from.x + (to.x - from.x) * k,
                          z: from.z + (to.z - from.z) * k,
                      };
                return {
                    ...at,
                    y:
                        from.y +
                        (to.y - from.y) * k +
                        Math.sin(k * Math.PI) * (around ? 2 : 3),
                    face: around ? Math.PI / 2 - a : Math.PI / 2,
                    size: 1.7,
                    flap: true,
                    crest: 1,
                    tilt: 0,
                };
            }
            if (isFight(game.stage)) {
                const proud = puffs > 0 ? 0.5 : 0;
                const size =
                    game.stage === 'r1'
                        ? 3.5 - (4 - game.queue.length) * 0.15
                        : 2.7 - game.turn * 0.25;
                return {
                    ...THRONE,
                    face: 0,
                    size: size + proud,
                    flap: page < 1.2 || puffs > 0 || phase === 'rain',
                    crest: page < 1.5 || puffs > 0 ? 1 : 0.45,
                    tilt:
                        page < 2
                            ? Math.sin(t * 6) * 0.3
                            : Math.sin(t * 1.2) * 0.12,
                };
            }
            if (out)
                return {
                    ...TALK.kiki,
                    size: 1.35,
                    flap: false,
                    crest: 0.05,
                    tilt: asker.now ? 0.3 : 0.1,
                };
            return undefined;
        },
        /** The box of Bu goes where Kiki goes. */
        get box(): (Point & { size?: number }) | undefined {
            if (run.isDinner) return DINNER.box;
            if (isFight(game.stage))
                return { x: THRONE.x + 1.75, y: -0.35, z: -7.75 };
            if (flight) {
                const at = run.kiki!;
                return { ...at, y: at.y - 0.4, size: 0.5 };
            }
            return out ? TALK.box : undefined;
        },
        step(keys: Input & { hold?: boolean }, dt: number) {
            const time = Math.min(dt, 0.05);
            game.time += time;
            notes.step(time);
            cue.step(time);
            guards = Math.max(0, guards - time);
            puffs = Math.max(0, puffs - time);
            slips = Math.max(0, slips - time);
            page += time;
            if (curtain > 0 && (curtain -= time) <= 0) hud();
            if (flight) {
                flight.time += time;
                if (flight.time >= flight.long) {
                    const { then } = flight;
                    flight = undefined;
                    then?.();
                }
            }
            if (run.limit !== undefined && (waited += time) > WAIT) late();
            const still = { ...keys, x: 0, z: 0, jump: false, use: false };
            if (phase === 'rain') {
                walk.step({ ...keys, use: false }, dt, 1.12);
                seeds.step(you, time);
                if (phase === 'rain' && !seeds.falls) {
                    go('talk');
                    cue.play(0.7, next);
                }
            } else if (roofNow() && !(slips > 0)) walk.step(keys, dt);
            else walk.step(still, dt);
            walk.look();
            if (run.isDinner) {
                folks.minh.act = 'stand';
                return;
            }
            // What they do down there. They change it for every question.
            folks.minh.act = scene === 'dance' ? 'dance' : 'stand';
            if (!sits) folks.sau.act = scene === 'pot' ? 'hold' : 'stand';
            folks.linh.act = scene === 'lamp' ? 'point' : 'stand';
            if (roofNow()) for (const id of FOLKS) lookAt(folks[id], you, time);
        },
        get goal(): Text {
            const { stage } = game;
            if (phase === 'opening')
                return both(
                    'Lấy lại thùng đồ từ tay Kiki',
                    'Get the box back from Kiki',
                );
            if (phase === 'lost' || phase === 'drill')
                return both(
                    'Luyện ba câu rồi đánh lại hiệp này',
                    'Practise three, then try the round again',
                );
            if (stage === 'r1') {
                if (phase === 'rain')
                    return both(
                        'Chạy ra khỏi bóng hạt dưa!',
                        'Run out of the shadows!',
                    );
                const n = Math.min(4, 5 - game.queue.length);
                return both(
                    `Đáp đúng điều Kiki hỏi · ${n}/4`,
                    `Answer what Kiki asks · ${n}/4`,
                );
            }
            if (stage === 'r2')
                return both(
                    `Hỏi câu mà sách không trả lời được · ${Math.min(3, game.turn + 1)}/3`,
                    `Ask what the book cannot answer · ${Math.min(3, game.turn + 1)}/3`,
                );
            if (roofNow()) {
                const n = roofs.indexOf(roofNow()!) + 1;
                return both(
                    `Kiki trốn ở đâu? Nghe rồi tới đó tìm · mái ${n}/3`,
                    `Where does Kiki hide? Listen and look there · roof ${n}/3`,
                );
            }
            if (stage === 'teach')
                return both(
                    'Dạy Kiki câu để nói khi nghe không hiểu',
                    'Teach Kiki what to say when it does not understand',
                );
            if (stage === 'try')
                return both('Hỏi thử Kiki một câu', 'Ask Kiki something');
            return both('Cơm tối với cả Con Dốc', 'Dinner with the whole hill');
        },
        get quest(): Text {
            const n = roundOf(game.stage);
            return run.isDinner
                ? both('Đồ đã về đúng nhà', 'Everything is home')
                : both(
                      `Kiki giữ thùng đồ của Bu · hiệp ${n}/4`,
                      `Kiki has the box · round ${n}/4`,
                  );
        },
        get mark(): Point | undefined {
            const roof = roofNow();
            if (!roof || cue.busy || flight) return undefined;
            // The way to the roof, never the place on it
            const { x0 } = ROOFS[roofs.indexOf(roof)];
            return you.x < x0 ? { x: x0 + 0.6, z: 0, y: 1.9 } : undefined;
        },
        get busy() {
            return !roofNow() && phase !== 'rain';
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return !game.began && game.stage === 'r1' && !game.time;
        },
        get pose() {
            const holds =
                isFight(game.stage) &&
                (phase === 'ask' || phase === 'look' || guards > 0);
            return { shows: holds ? THRONE : undefined };
        },
        get shot() {
            const { stage } = game;
            // Look where it flies
            if (flight && !flight.round) {
                const { from, to, time, long } = flight;
                const x = from.x + (to.x - from.x) * Math.min(1, time / long);
                const mid = (x + you.x) / 2;
                return {
                    still: {
                        at: { x: mid, y: 0.3, z: -0.8 },
                        from: {
                            x: mid,
                            y: 5.2,
                            z: 9.5 + Math.abs(x - you.x) * 0.25,
                        },
                    },
                };
            }
            if (run.isDinner)
                return {
                    still: {
                        at: { x: 0.2, y: 0.55, z: -1.3 },
                        from: shows
                            ? { x: 1.6, y: 2.7, z: 4.9 }
                            : { x: 0.9, y: 3.1, z: 5.6 },
                    },
                };
            if (sits)
                return {
                    still: {
                        at: { x: STEP.bu.x - 0.5, y: 0.15, z: STEP.bu.z },
                        from: { x: STEP.bu.x + 1, y: 1.9, z: STEP.bu.z + 5 },
                    },
                };
            if (phase === 'lost')
                return {
                    still: {
                        at: { x: 0, y: 0.5, z: -5 },
                        from: { x: 1.2, y: 2.9, z: 6.6 },
                    },
                };
            if (phase === 'opening')
                return {
                    still: {
                        at: { x: 0, y: 1.1, z: -5 },
                        from: { x: 1.4, y: 2.3, z: 6.4 },
                    },
                };
            if (scene) {
                const x = FOCUS[scene];
                return {
                    still: {
                        at: { x: x * 0.72, y: -1.35, z: -10 },
                        from: { x: x * 0.6, y: 3.5, z: 0.6 },
                    },
                };
            }
            if (stage === 'r2')
                return {
                    still: {
                        at: { x: 0.6, y: -0.1, z: -5 },
                        from: { x: 1.2, y: 3.2, z: 7.6 },
                    },
                };
            if (isFight(stage))
                return {
                    still: {
                        at: { x: you.x * 0.45, y: -0.2, z: -2.4 },
                        from: { x: you.x * 0.5, y: 9, z: 9.6 },
                    },
                };
            if (stage === 'teach' || stage === 'try')
                return out
                    ? { still: between(you, { ...TALK.kiki, y: 0.1 }, 0.95) }
                    : undefined;
            return { zoom: 1.12 };
        },
        get sky() {
            return phase === 'lost' || phase === 'drill'
                ? { mood: DIM }
                : undefined;
        },
        get tune() {
            if (phase === 'lost' || phase === 'drill' || phase === 'opening')
                return undefined;
            if (isFight(game.stage)) return 'seeds';
            return roofNow() ? 'cart' : 'morning';
        },
        timed: (on: boolean) => {
            timed = on;
        },
        nudge: () => undefined,
        /** Where Kiki hides and what it asks is the puzzle. */
        hidesMeaning: ({ en }: Line) =>
            roofs.some(
                ({ id, call: own }) => own.en === en && !past(game, id),
            ) ||
            (game.stage === 'r1' &&
                game.queue.some((id) => surpriseOf(id).question.en === en)),
        save: () => store.save(game),
        probe: (): object => ({
            game,
            phase,
            scene,
            pick: run.pick?.options.map(({ id }) => id),
            asking: asker.now?.id,
            seeds: seeds.list,
            kiki: run.kiki,
            mark: run.mark,
            reason: notes.now?.text.vi,
            goal: run.goal.vi,
            cue: cue.busy,
            slips,
            flies: !!flight,
            limit: run.limit,
        }),
    } satisfies Run & Record<string, unknown>;
    return run;
}
export type BossRun = ReturnType<typeof createRun>;
