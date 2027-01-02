/** Chapter 3 while it runs: three questions, an hour that is not here yet, and an interview. Draws nothing. */
import { MOODS } from '@/features/town/engine/sky';
import type { Box } from '@/features/town/engine/walk';
import type { Line } from '../../../../data/types';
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
import { away, within, type Spot } from '../../../../street/logic/spot';
import {
    bodies,
    createReasons,
    createTeller,
    faceTo,
    glide,
    lookFrom,
    stepBeside,
    STILL,
    type Emit,
    type Keys,
} from '../../kit/stage';
import { judge } from '../../kit/words';
import { ROOM, SEATS } from '../../place/bakery';
import {
    BUS,
    CLOCK_SIDE,
    DOOR,
    HAND,
    map,
    MOUTHS,
    PIPES,
    PLACES,
    STALLS,
    START,
    STOP,
    THIEF,
    TODAY,
    TRUCK_BOX,
    WAITS,
} from '../data/map';
import {
    ASKS,
    found,
    goals,
    misses,
    puzzles,
    QUESTIONS,
    questions,
    quests,
    replies,
    said,
    ways,
    words,
    type AskId,
    type QuestionId,
} from '../data/talk';
import { nextAsk, store, type Game } from '../logic/game';
import {
    BACK,
    BIKES,
    BUS_AT,
    during,
    FAST,
    HEARS,
    HURRY,
    MEETS,
    MINUTE,
    MISSED,
    TRUCK_AT,
} from '../logic/morning';

export type Near = Target &
    (
        | { kind: 'thu' | 'clock' | 'door' | 'bus' }
        | { kind: 'ask' | 'place'; id: AskId }
        | { kind: 'stall'; id: string }
    );

const PULL = 1.1;
/** Seconds on the bus. */
export const RIDE = 3.4;
const SKY = { mood: MOODS.morning };
/** One of these is right, and not always the first. */
export const FIRST: Record<QuestionId, 'right' | 'wrong'> = {
    job: 'wrong',
    start: 'right',
    angry: 'wrong',
};

export function createRun(saved: Game, emit: Emit) {
    const game: Game = {
        ...saved,
        asked: [...saved.asked],
        got: [...saved.got],
        answered: [...saved.answered],
        missed: { ...saved.missed },
    };
    const teller = createTeller(emit);
    const reasons = createReasons(emit);
    const change = () => emit({ type: 'change' });
    const keep = () => emit({ type: 'mission' });

    let timed = true;
    let fast = false;
    let asking: AskId | undefined;
    let ready = false;
    let pulled = 0;
    /** Nobody was here: a sheet of paper flies away. */
    let blown: { at: Spot; time: number } | undefined;
    let ride: number | undefined;
    /** Thu has called you to the bus, on this try. */
    let called = false;
    /** The bikes have just sent you back: not in every frame. */
    let told = 0;
    /** The question that Mr. Ba asks now, and whether you may answer. */
    let question: QuestionId | undefined;
    let open = false;
    /** 1 you are back, 2 Ms. Ngan runs, 3 you see who has the news. */
    let end = 0;
    let endTime = 0;
    /** The pipe that has told its story. */
    let heard: Spot | undefined;

    const atClock = game.stage === 'clock';
    const people = {
        thu: person(atClock ? CLOCK_SIDE.thu : TODAY.thu),
        khang: person(atClock ? CLOCK_SIDE.khang : TODAY.khang),
        ngan: person(TODAY.ngan),
        ba: person(TODAY.ba),
    };
    const isMorning = () => game.stage === 'morning';
    const isToday = () =>
        ['thu', 'ask', 'clock'].includes(game.stage) || end > 0;
    const has = (id: AskId) => game.got.includes(id);
    const all = () => game.got.length === ASKS.length;
    const here = (id: AskId) => during(game.clock, MEETS[id]);
    const busy = () =>
        !!asking || ride !== undefined || game.stage === 'talk' || end > 0;

    function* targets(): Generator<Near> {
        if (busy() || teller.waits) return;
        const { stage } = game;
        if (stage === 'thu')
            yield {
                kind: 'thu',
                x: people.thu.x,
                z: people.thu.z,
                y: 1.7,
                word: words.talk,
                tells: true,
            };
        if (stage === 'ask')
            for (const id of ASKS)
                if (!game.asked.includes(id))
                    yield {
                        kind: 'ask',
                        id,
                        x: people[id].x,
                        z: people[id].z,
                        y: 1.8,
                        word: words.ask,
                        tells: true,
                    };
        if (stage === 'clock')
            yield {
                kind: 'clock',
                ...HAND,
                word: words.pull,
                tells: true,
                hold: { part: () => pulled / PULL },
            };
        if (stage !== 'morning') return;
        for (const id of ASKS)
            if (!has(id))
                yield {
                    kind: 'place',
                    id,
                    ...PLACES[id].you,
                    word: here(id) ? words.talk : words.look,
                    tells: true,
                };
        if (!has('ngan'))
            for (const [i, spot] of STALLS.entries())
                yield {
                    kind: 'stall',
                    id: `${i}`,
                    ...spot,
                    word: words.look,
                    tells: true,
                };
        if (!has('ba'))
            yield { kind: 'door', ...DOOR, word: words.knock, tells: true };
        if (during(game.clock, BUS_AT))
            yield { kind: 'bus', ...STOP, word: words.board, tells: true };
    }

    function nobody(at: Spot, why: keyof typeof misses, id?: AskId) {
        blown = { at: { x: at.x, z: at.z }, time: 0 };
        game.empty++;
        if (id) {
            const missed = (game.missed[id] ?? 0) + 1;
            game.missed[id] = missed;
            if (missed >= HELP_AFTER) emit({ type: 'help', page: 3 });
        }
        reasons.show({ right: false, text: misses[why], title: words.empty });
        emit({ type: 'effect', name: 'paper', at });
        keep();
    }
    function act(near: Near) {
        switch (near.kind) {
            case 'thu':
                teller.say([said.thu], () => {
                    game.stage = 'ask';
                    keep();
                });
                break;
            case 'ask':
                asking = near.id;
                ready = true;
                reasons.clear();
                change();
                break;
            case 'place': {
                const { id } = near;
                if (!here(id))
                    return nobody(
                        PLACES[id].who,
                        game.clock < MEETS[id][0] ? 'early' : 'late',
                        id,
                    );
                game.got.push(id);
                reasons.show({
                    right: true,
                    title: words.found,
                    line: replies[id],
                    text: found[id],
                });
                emit({ type: 'help' });
                emit({ type: 'effect', name: 'clue', at: near });
                // He has no time to talk, but Thu will call you.
                if (id !== 'ba') teller.say([ways[id]], undefined, head(id));
                keep();
                break;
            }
            case 'stall':
                nobody(near, 'stall', 'ngan');
                break;
            case 'door':
                if (during(game.clock, HEARS))
                    teller.say([said.back], undefined, { ...DOOR, y: 2.2 });
                reasons.show({
                    right: false,
                    text: misses.front,
                    title: words.empty,
                });
                game.missed.ba = (game.missed.ba ?? 0) + 1;
                emit({ type: 'effect', name: 'drop', at: DOOR });
                keep();
                break;
            case 'bus':
                if (!all()) {
                    reasons.show({ right: false, text: misses.things });
                    return change();
                }
                ride = 0;
                fast = false;
                reasons.clear();
                emit({ type: 'effect', name: 'ring', at: STOP });
                change();
                break;
        }
    }
    const head = (id: AskId): Point => ({
        ...PLACES[id].who,
        y: id === 'khang' ? 2.6 : 1.7,
    });

    const nobodyThere = (box: Box, { x, z }: Spot, pad = 0.25) =>
        !within([box[0] - pad, box[1] + pad, box[2] - pad, box[3] + pad], {
            x,
            z,
        });
    /** What fills the street at this time. */
    function full(): readonly Box[] {
        if (!isMorning()) return [];
        return [
            ...(during(game.clock, BIKES) ? MOUTHS : []),
            ...(during(game.clock, TRUCK_AT) ? [TRUCK_BOX] : []),
        ];
    }
    const walk = createWalker<Near>(map, emit, {
        at: atClock ? CLOCK_SIDE.bu : START,
        targets,
        act,
        solids: (): Box[] => [
            ...(isToday() && !end ? bodies(Object.values(people)) : []),
            // Never around you: then you could not get out.
            ...full().filter((box) => nobodyThere(box, walk.you, 0.19)),
        ],
    });
    walk.you.face = START.face;

    function goTomorrow(clock: number) {
        game.stage = 'morning';
        game.clock = clock;
        called = false;
        reasons.clear();
        pulled = 0;
        emit({ type: 'blink' });
        emit({ type: 'effect', name: 'turnDay', at: HAND });
        walk.put({ x: START.x, z: START.z - 1 }, START.face);
        keep();
    }
    function startTalk() {
        game.stage = 'talk';
        ride = undefined;
        emit({ type: 'blink' });
        walk.put(SEATS.bu, SEATS.bu.face);
        Object.assign(people.thu, SEATS.thu);
        Object.assign(people.ba, SEATS.ba);
        keep();
        teller.pause(1.3, askNext);
    }
    function askNext() {
        question = QUESTIONS.find((id) => !game.answered.includes(id));
        open = false;
        if (!question) return finish();
        teller.say([questions[question].ask], () => {
            open = true;
            change();
        });
        change();
    }
    function finish() {
        end = 1;
        endTime = 0;
        emit({ type: 'blink' });
        emit({ type: 'effect', name: 'turnDay', at: HAND });
        reasons.clear();
        walk.put(CLOCK_SIDE.bu, CLOCK_SIDE.bu.face);
        Object.assign(people.thu, CLOCK_SIDE.thu);
        Object.assign(people.khang, CLOCK_SIDE.khang);
        Object.assign(people.ba, TODAY.ba);
        Object.assign(people.ngan, { x: 33, z: 4.2, face: -1.5 });
        keep();
        teller.pause(1.2, () =>
            teller.say([said.sure], () => {
                end = 2;
                teller.say([said.hook], () => {
                    end = 3;
                    endTime = 0;
                    emit({ type: 'effect', name: 'paper', at: THIEF });
                    teller.pause(4.2, () => {
                        game.stage = 'done';
                        keep();
                        emit({ type: 'over' });
                    });
                });
            }),
        );
    }
    /** It was closed in the middle of the talk. */
    let resumed = game.stage === 'talk';
    /** It was closed when everybody had answered, on the way to the clock. */
    if (game.stage === 'ask' && !nextAsk(game)) game.stage = 'clock';

    function today(dt: number) {
        const goes = (
            who: Person,
            to: Spot & { face: number },
            quick = 2.4,
        ) => {
            if (!walkTo(who, to, quick, dt)) return;
            stand(who, dt);
            turnTo(who, to.face, 6, dt);
        };
        const clock = game.stage === 'clock' || end > 0;
        goes(people.thu, clock ? CLOCK_SIDE.thu : TODAY.thu);
        goes(people.khang, clock ? CLOCK_SIDE.khang : TODAY.khang, 3.4);
        goes(people.ba, TODAY.ba);
        goes(
            people.ngan,
            end > 1
                ? { x: 23.7, z: 3.6, face: -1.9 }
                : end
                  ? people.ngan
                  : TODAY.ngan,
            5,
        );
    }
    function morning(dt: number, moves: boolean) {
        const before = game.clock;
        if (timed || moves || fast)
            game.clock += (dt / MINUTE) * (fast ? FAST : 1);
        if (Math.floor(before / 5) !== Math.floor(game.clock / 5))
            emit({ type: 'effect', name: 'tick', at: walk.you });
        if (all() && !called && during(game.clock, [HURRY, BUS_AT[1]])) {
            called = true;
            teller.say([ways.ba], undefined, { ...WAITS, y: 1.6 });
        }
        if (game.clock >= BUS_AT[1]) {
            goTomorrowAgain();
            return;
        }
        // Somebody rides into you when you stand in the street.
        const { you } = walk;
        told = Math.max(0, told - dt);
        if (!during(game.clock, BIKES)) return;
        for (const mouth of MOUTHS)
            if (!nobodyThere(mouth, you, 0.45)) {
                if (!nobodyThere(mouth, you, 0.19))
                    walk.put({ x: you.x, z: mouth[3] + 0.6 }, 0);
                if (told) continue;
                told = 7;
                emit({ type: 'effect', name: 'ring', at: you });
                reasons.show({
                    right: false,
                    text: misses.bikes,
                    title: { en: 'Full of bikes', vi: 'Đầy xe đạp' },
                });
            }
    }
    /** Each pipe has one story, in the order in which you find them. */
    function whisper() {
        const line = said.ducks[game.ducks];
        if (!line || teller.on) return;
        const pipe = PIPES.find(
            (at) => at !== heard && away(at, walk.you) < 3.5,
        );
        if (!pipe) return;
        heard = pipe;
        game.ducks++;
        teller.say([line], undefined, { ...pipe, y: 1 });
    }
    /** The bus has gone. Nothing is lost but a few minutes. */
    function goTomorrowAgain() {
        fast = false;
        game.clock = MISSED;
        called = false;
        emit({ type: 'blink' });
        emit({ type: 'effect', name: 'back', at: walk.you });
        reasons.show({
            right: false,
            text: misses.bus,
            title: { en: 'The bus has left', vi: 'Lỡ xe rồi' },
        });
        keep();
    }

    return {
        walk,
        game,
        map,
        people,
        get today() {
            return isToday() || game.stage === 'done';
        },
        get asking() {
            return asking;
        },
        get ready() {
            return ready && !!asking;
        },
        get pulled() {
            return pulled / PULL;
        },
        get ride() {
            return ride;
        },
        get blown() {
            return blown;
        },
        get fast() {
            return fast;
        },
        get question() {
            return question;
        },
        /** You may choose what Thu says. */
        get open() {
            return open && !!question;
        },
        get end() {
            return end;
        },
        get endTime() {
            return endTime;
        },
        get reason() {
            return reasons.now;
        },
        here,
        answer(pieces: readonly string[]) {
            if (!asking || !ready) return;
            const id = asking;
            const puzzle = puzzles[id];
            const { right, why, reply } = judge(puzzle, pieces);
            if (!right) {
                const missed = (game.missed[id] ?? 0) + 1;
                game.missed[id] = missed;
                reasons.show({ right, text: why });
                if (missed >= HELP_AFTER)
                    emit({ type: 'help', page: puzzle.page });
                teller.say([reply!]);
                return keep();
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
            teller.say([line, replies[id]], () => {
                asking = undefined;
                game.asked.push(id);
                if (!nextAsk(game)) game.stage = 'clock';
                keep();
            });
        },
        /** Ten minutes back, as often as you like. */
        back() {
            if (!isMorning() || ride !== undefined || game.clock <= 0) return;
            game.clock = Math.max(0, game.clock - BACK);
            called = game.clock >= HURRY;
            fast = false;
            emit({ type: 'blink' });
            emit({ type: 'effect', name: 'back', at: walk.you });
            keep();
        },
        /** The time runs while you hold the key. */
        hurry(on: boolean) {
            const next = on && isMorning() && ride === undefined;
            if (next === fast) return;
            fast = next;
            change();
        },
        /** What Thu says to Mr. Ba. */
        choose(kind: 'right' | 'wrong') {
            if (!open || !question) return;
            const id = question;
            const { right, wrong, because, why } = questions[id];
            if (kind === 'wrong') {
                game.missed[id] = (game.missed[id] ?? 0) + 1;
                open = false;
                reasons.show({ right: false, text: why, line: wrong });
                teller.say([wrong, said.interesting], () => {
                    open = true;
                    change();
                });
                return keep();
            }
            open = false;
            reasons.show({ right: true, text: because, line: right });
            teller.say([right], () => {
                game.answered.push(id);
                keep();
                askNext();
            });
            change();
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            game.time += time;
            teller.step(time);
            reasons.step(time);
            if (blown && (blown.time += time) > 3) blown = undefined;
            if (resumed) {
                resumed = false;
                startTalk();
            }
            const { you } = walk;
            if (isToday()) today(time);
            else if (game.stage === 'talk')
                for (const who of [people.thu, people.ba]) stand(who, time);
            if (end) {
                endTime += time;
                walk.step(STILL, dt);
                faceTo(you, end === 2 ? people.ngan : people.thu, time);
                return;
            }
            if (ride !== undefined) {
                ride += time;
                const go = glide(ride, 0.5, RIDE + 1);
                you.x = STOP.x - go * 17;
                you.z += (BUS.z - you.z) * (1 - Math.exp(-7 * time));
                you.face = -Math.PI / 2;
                walk.wait(dt);
                if (ride > RIDE) startTalk();
                return;
            }
            const still =
                !!asking ||
                game.stage === 'talk' ||
                (teller.waits && !isMorning());
            walk.step(still ? STILL : keys, dt);
            if (walk.near?.kind === 'clock' && keys.hold && !still) {
                pulled += time;
                if (pulled >= PULL) goTomorrow(0);
            } else pulled = Math.max(0, pulled - time * 3);
            if (asking) stepBeside(you, people[asking], time);
            else if (game.stage === 'thu' && teller.waits)
                stepBeside(you, people.thu, time);
            else if (game.stage === 'talk')
                faceTo(you, { x: ROOM.x, z: ROOM.z }, time);
            if (isMorning()) {
                morning(time, !!(keys.x || keys.z));
                whisper();
            }
            walk.look();
        },
        get goal() {
            const { stage } = game;
            if (stage === 'done') return;
            if (end) return goals.end;
            if (ride !== undefined) return goals.ride;
            if (stage === 'thu') return goals.thu;
            if (stage === 'ask') return goals.ask(game.asked.length);
            if (stage === 'clock') return goals.clock;
            if (stage === 'talk') return goals.talk(game.answered.length);
            return all() ? goals.bus : goals.morning(game.got.length);
        },
        get quest() {
            if (isMorning()) return quests.morning;
            return game.stage === 'talk' ? quests.talk : quests.ask;
        },
        get mark(): Point | undefined {
            if (busy() || teller.waits || game.stage === 'done') return;
            const { stage } = game;
            if (stage === 'thu') return { ...people.thu, y: 2 };
            if (stage === 'ask') {
                const id = nextAsk(game);
                return id && { ...people[id], y: 2.1 };
            }
            if (stage === 'clock') return { ...HAND, y: 3.3 };
            if (all()) return { ...STOP, y: 2.4 };
            // The first one is easy. Later it helps only who has looked in vain.
            const id = ASKS.find((each) => !has(each))!;
            if (!game.got.length || (game.missed[id] ?? 0) >= HELP_AFTER)
                return { ...PLACES[id].you, y: 2.9 };
        },
        get busy() {
            return busy();
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'thu' && game.time === 0;
        },
        get shot(): Shot | undefined {
            if (end === 3 || game.stage === 'done')
                return lookFrom({ x: 53.6, y: 1, z: 2.6 }, 8, 0.5);
            if (end) return lookFrom({ x: 21.8, y: 1, z: 2.6 }, 7.6, 0.45);
            if (ride !== undefined)
                return lookFrom({ x: 32 - ride * 2, y: 0.9, z: 6.6 }, 11, 0.6);
            if (game.stage === 'talk')
                return lookFrom({ x: ROOM.x - 0.5, y: 1, z: ROOM.z }, 7, 0.34);
            if (asking) return { talk: people[asking] };
            if (game.stage === 'thu' && teller.waits)
                return { talk: people.thu };
            if (isMorning()) return { zoom: 1.25 };
        },
        get sky() {
            return game.stage === 'morning' || (game.stage === 'talk' && !end)
                ? SKY
                : undefined;
        },
        get tune() {
            if (end === 3) return 'dark';
            if (!isMorning()) return 'square';
            return game.clock > BUS_AT[0] ? 'hurry' : 'tomorrow';
        },
        talks: teller.talks,
        timed(on: boolean) {
            timed = on;
        },
        nudge() {
            return undefined;
        },
        /** What they say is the puzzle, until you have been there. */
        hidesMeaning: (line: Line) =>
            ASKS.some(
                (id, i) =>
                    (line.en === replies[id].en && !has(id)) ||
                    (line.en === ways[id].en &&
                        (i < 2 ? !has(ASKS[i + 1]) : isMorning())),
            ) ||
            QUESTIONS.some(
                (id) =>
                    line.en === questions[id].ask.en &&
                    !game.answered.includes(id),
            ),
        save: () => store.save(game),
        probe: () => ({
            stage: game.stage,
            asked: game.asked,
            got: game.got,
            answered: game.answered,
            minutes: game.clock,
            asking,
            ready,
            question,
            open,
            riding: ride !== undefined,
            end,
            talking: teller.on,
        }),
    } satisfies Run & Record<string, unknown>;
}
export type MorningRun = ReturnType<typeof createRun>;
