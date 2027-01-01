/** Everything that moves in chapter 3, frame by frame. Knows nothing of drawing, sound or React. */
import type { Input } from '@/features/town/engine/player';
import type { MoodLight } from '@/features/town/engine/sky';
import type { Box } from '@/features/town/engine/walk';
import type { Line } from '../../../data/types';
import type { Shot, StreetEvent, Target } from '../../chapter';
import {
    lookAt,
    person,
    runAway,
    stand,
    turnTo,
    type Person,
} from '../../engine/person';
import { createWalker } from '../../engine/walker';
import { count, limitOf, sentence, type Limit } from '../../logic/sentence';
import { away, within, type Spot } from '../../logic/spot';
import {
    BEHIND,
    CARD,
    crates,
    DEAD_END,
    FALLS,
    isDry,
    map,
    parts,
    people,
    POSTER,
    rests,
    RESUME,
    SEEN,
    shut,
    beside,
    slots,
    tellers,
    WONDERS,
    type Somebody,
} from '../data/map';
import {
    goals,
    hurries,
    isCarried,
    nudges,
    opens,
    QUEST,
    originals,
    points,
    questions,
    said,
    shouts,
    type QuestionId,
    type TracedId,
} from '../data/mission';
import * as rules from '../logic/mission';
import type { Poster } from '../logic/mission';
import { inkOf, shower, soak, wordsOf } from '../logic/rain';

/** Metres a second, and how much quicker after every mistake of yours. */
const SPEED = { first: 6, more: 0.35 };
/** Seconds between two windows that start to believe it. */
const SPREADS = 9;
/** Seconds you see them from afar, and the longest it may take until then. */
const REVEAL = { shown: 2.6, most: 9 };
/** Seconds of the dark in which they get away. */
const DARK = 0.45;
/** Seconds you look for somebody who was only described, before the arrow helps. */
const SEARCH = 12;
/** Seconds somebody is angry, and the sign falls. */
const ANGRY = 2.6;
export const FALL = 0.55;
/** The end of the street and the theatre. None of the three may be in these two: it would look like a hint. */
const THERE = {
    from: { x: 57.1, y: 1.8, z: 2.9 },
    at: { x: 55.9, y: 0.95, z: -1.6 },
};
/** While you talk: from the side, so you see both faces. Lower than the awnings, before the lamps. */
const besides = ({ x, z }: Spot) => ({
    from: { x: x + 0.55, y: 1.65, z: z + 4.1 },
    at: { x: x - 0.3, y: 0.62, z: z + 0.2 },
});
const THEATRE = {
    from: { x: 58, y: 1.9, z: 2.5 },
    at: { x: 80, y: 3.4, z: 0.6 },
};

const light = (dim: number, sky: string, ambient: string): MoodLight => ({
    sky,
    ambient,
    ambientPower: 0.6 * dim,
    sun: '#a8b4ff',
    sunPower: 0.3 * dim,
    sunAt: [10, 16, 12],
    lamp: 1,
    stars: 0,
    paint: '#a9a6dc',
});
/** It pours; and the moment in which they get away. */
const POURS = light(0.82, '#221b45', '#8f8ad8');
const BLACK = light(0.25, '#0d0a1c', '#5a548c');

/** Somebody else says these, not Bu. */
type Told = Exclude<TracedId, 'doubt'>;
type Talker = 'hoa' | 'tu' | 'lan' | Somebody;
type Near = Target &
    (
        | { kind: 'talk'; id: Talker }
        | { kind: 'wrong'; id: 'florist' | 'blue' }
        | { kind: 'poster'; id: string }
        | { kind: 'paper'; id: string; poster: Poster }
        | { kind: 'card' }
    );

export type Event =
    | StreetEvent
    | { type: 'shower'; now: 'thunder' | 'pour' | 'drizzle' }
    | { type: 'angry'; who: Talker }
    | { type: 'fell' }
    | { type: 'whisper'; n: number }
    | { type: 'paper'; right: boolean }
    | { type: 'vanish' }
    | { type: 'letter' };

export type StreetRun = ReturnType<typeof createRun>;

export function createRun(start: rules.Mission, emit: (event: Event) => void) {
    let mission = start;
    let asking: QuestionId | undefined;
    let limit: Limit | undefined;
    let timed = true;
    let talks = false;
    /** Seconds since you got the words. The showers begin anew with every round. */
    let carried = 0;
    let falls = mission.sign ? FALL : 0;
    let told = { wash: mission.lost > 0, all: false };
    let wasWet = false;
    let now: ReturnType<typeof shower> = 'drizzle';
    let angry: { who: Talker; left: number } | undefined;
    /** Gets angry as soon as this is said. */
    let upset: { who: Talker; at: Line } | undefined;
    let nextWhisper = SPREADS;
    /** How long you have been looking for the next one in the rumour. */
    let searches = 0;
    /** The last window that whispered, for as long as it is read. */
    let whisper: { n: number; left: number } | undefined;
    /** Until you see who puts up the posters; then until they run. */
    let waits: number | undefined;
    let reveal: number | undefined;
    let dark = 0;
    /** No sudden changes of the light. */
    let soft = false;
    /** Until the letter is there. */
    let letterIn: number | undefined;
    let reading = false;
    let over = false;
    let busyPaws = 0;
    /** The papers they have been at already. */
    const up = new Set<string>();
    const nameOf = ({ stretch, slot }: Pick<Poster, 'stretch' | 'slot'>) =>
        `${stretch}.${slot}`;

    const cast = {
        hoa: person(people.hoa),
        tu: person(people.tu),
        lan: person(people.lan),
    };
    const shadow = { ...person(SEEN), rest: 0, point: 0, waits: false };
    /** They are on the street at all. */
    const isOut = () => {
        const stage = rules.stageOf(mission);
        return stage === 'chase' || (stage === 'trace' && reveal !== undefined);
    };

    function change(next: rules.Mission) {
        if (next === mission) return;
        mission = next;
        emit({ type: 'mission' });
    }

    /** Where you go on with this saved game. */
    function resume(): Spot {
        const stage = rules.stageOf(mission);
        const next = rules.nextOf(mission);
        if (stage === 'carry')
            return next === 'bed'
                ? RESUME.lan
                : next === 'music'
                  ? RESUME.booth
                  : RESUME.hoa;
        if (stage === 'poster') return RESUME.lan;
        if (stage === 'trace')
            return next === 'rumour'
                ? RESUME.lan
                : next === 'claim'
                  ? { x: people.auntie.x, z: -1.1 }
                  : next === 'deny'
                    ? RESUME.vendor
                    : beside(people.uncle);
        if (stage === 'chase') return RESUME.chase[mission.stretch];
        return stage === 'card' ? RESUME.card : RESUME.booth;
    }
    function place() {
        const stage = rules.stageOf(mission);
        if (stage === 'chase') {
            const { stretch } = mission;
            const at = rests[stretch].way.at(-1)!;
            Object.assign(shadow, at, {
                rest: stretch,
                point: rests[stretch].way.length,
                waits: true,
            });
        }
        // The end of a talk was not saved: it goes on from the next thing.
        if (stage === 'trace') {
            const next = rules.nextOf(mission);
            if (next === 'doubt') askIn = 0.5;
            if (!next) waits = 0.5;
        }
        if (rules.nextOf(mission) === 'bed' && mission.met) askIn = 0.5;
        if (stage === 'letter') letterIn = 1;
    }
    /** A question that comes by itself, when all is said. */
    let askIn: number | undefined;

    function solids(): Box[] {
        const boxes = [shut.shop, shut.backDoor];
        if (rules.stageOf(mission) === 'gate' || !mission.chase)
            boxes.push(shut.plaza);
        if (falls >= FALL) boxes.push(shut.sign);
        return boxes;
    }

    function* targets(): Generator<Near> {
        if (asking || reading || reveal !== undefined) return;
        const stage = rules.stageOf(mission);
        const next = rules.nextOf(mission);
        if (stage === 'gate') yield talkTo('hoa');
        else if (stage === 'carry' && isCarried(next) && next !== 'bed')
            yield talkTo(originals[next].to);
        else if (stage === 'poster')
            yield {
                kind: 'poster',
                id: 'pole',
                ...POSTER,
                over: 0.75,
                word: { en: 'Read', vi: 'Đọc' },
                tells: true,
            };
        else if (stage === 'trace' && next && next !== 'doubt') {
            const { who, wrong } = tellers[next as Told];
            yield talkTo(who);
            if (wrong)
                yield {
                    kind: 'wrong',
                    id: wrong,
                    ...people[wrong],
                    y: 1.5,
                    word: 'talk',
                };
        } else if (stage === 'chase') {
            for (const poster of mission.posters) {
                if (poster.torn || poster.stretch !== mission.stretch) continue;
                if (!up.has(nameOf(poster))) continue;
                yield {
                    kind: 'paper',
                    id: nameOf(poster),
                    poster,
                    ...slots[poster.stretch][poster.slot],
                    // Under the words
                    y: 0.7,
                    word: { en: 'Tear down', vi: 'Xé' },
                    tells: !mission.posters.some(({ torn }) => torn),
                };
            }
        } else if (stage === 'card')
            yield { kind: 'card', ...CARD, y: 0.2, word: 'take' };
    }
    const talkTo = (who: Talker): Near => ({
        kind: 'talk',
        id: who,
        x: people[who].x,
        // Behind the noodles and the sill you cannot get nearer.
        z: people[who].z + 0.3,
        y: 1.55,
        word: 'talk',
    });

    /** Somebody wants to hear it now. */
    function open(id: QuestionId) {
        asking = id;
        limit = limitOf(questions[id], !mission.solved.length, timed);
        busyPaws = 0.3;
    }
    function act(near: Near) {
        if (near.kind === 'talk') {
            if (!mission.met) {
                change({ ...mission, met: true });
                carried = 0;
                emit({
                    type: 'say',
                    lines: [said.shy, originals.left.line],
                });
                return;
            }
            const id = rules.nextOf(mission)!;
            open(id);
            if (id === 'bed' || id === 'doubt') return;
            if (!isCarried(id))
                emit({ type: 'effect', name: 'rumble', at: you });
            emit({ type: 'say', lines: [opens[id]] });
        } else if (near.kind === 'wrong') {
            emit({
                type: 'say',
                lines: [said[near.id === 'blue' ? 'blue' : 'flowers']],
            });
            believe();
        } else if (near.kind === 'poster') {
            change({ ...mission, poster: true });
            emit({ type: 'effect', name: 'rustle', at: you });
            emit({ type: 'say', lines: [said.ghost] });
            nextWhisper = 6;
        } else if (near.kind === 'paper') {
            const { stretch, slot } = near.poster;
            const { mission: next, right } = rules.tear(mission, stretch, slot);
            emit({ type: 'effect', name: 'rip', at: near });
            change(next);
            emit({ type: 'paper', right });
            if (!right) laugh();
        } else {
            change(rules.takeCard(mission));
            emit({ type: 'say', lines: [said.smell] });
            letterIn = 7;
        }
    }

    /* The words */

    function carry(dt: number) {
        const load = rules.carriedBy(mission);
        if (!load || asking) return;
        carried += dt;
        const { round, words } = load;
        const next = shower(round, carried);
        if (next !== now) emit({ type: 'shower', now: next });
        now = next;
        const wet = map.puddles.some(
            ([x, z, r]) => you.air === 0 && away(you, { x, z }) < r,
        );
        const before = mission.lost;
        // Not before you have heard them.
        const lost =
            carried < 1.5
                ? before
                : soak(
                      before,
                      words,
                      {
                          dry: isDry(you),
                          pours: now === 'pour',
                          splash: wet && !wasWet,
                      },
                      dt,
                  );
        wasWet = wet;
        if (lost !== before) mission = { ...mission, lost };
        if (Math.floor(lost) > Math.floor(before)) {
            emit({ type: 'effect', name: 'drip', at: you });
            if (!told.wash && !talks) {
                told = { ...told, wash: true };
                emit({ type: 'say', lines: [said.runs] });
            }
            if (lost >= words && !told.all) {
                told = { ...told, all: true };
                emit({ type: 'say', lines: [said.gone] });
            }
        }
        if (mission.sign) falls = Math.min(FALL, falls + dt);
        else if (round === 1 && within(FALLS, you)) {
            change({ ...mission, sign: true });
            falls = 0.01;
            emit({ type: 'effect', name: 'gust', at: you });
        }
    }
    let crashed = mission.sign;
    function crash() {
        if (crashed || falls < FALL) return;
        crashed = true;
        emit({ type: 'effect', name: 'slam', at: { x: 48.8, z: -1.5 } });
        emit({ type: 'fell' });
        emit({ type: 'say', lines: [said.sign] });
    }

    /* The rumour */

    function believe() {
        const next = rules.spread(mission);
        if (next.spread === mission.spread) return;
        const me = rules.meetsItself(mission, next);
        change(next);
        shown(me);
    }
    function shown(me: boolean) {
        const n = mission.spread - 1;
        whisper = { n, left: 4 };
        emit({ type: 'whisper', n });
        if (me) emit({ type: 'say', lines: [said.me] });
    }
    function gossip(dt: number) {
        if (whisper) {
            whisper = { ...whisper, left: whisper.left - dt };
            if (whisper.left <= 0) whisper = undefined;
        }
        if (rules.stageOf(mission) !== 'trace' || asking) return;
        if (!rules.nextOf(mission) || rules.nextOf(mission) === 'doubt') return;
        searches += dt;
        nextWhisper -= dt;
        if (nextWhisper > 0) return;
        nextWhisper = SPREADS;
        believe();
    }

    /* The chase */

    function laugh() {
        shadow.rise = 2.6;
        emit({ type: 'effect', name: 'laugh', at: shadow });
    }
    function chase(dt: number) {
        const stretch = parts.findLastIndex(
            (area, i) => i <= mission.stretch + 1 && within(area, you),
        );
        if (stretch === mission.stretch + 1) {
            const { mission: next, slips } = rules.pass(mission, stretch);
            change(next);
            if (slips) laugh();
        }
        // Up and down from laughing, where nothing has to be jumped over
        if (shadow.waits) {
            shadow.rise -= 9.8 * dt;
            shadow.air = Math.max(0, shadow.air + shadow.rise * dt);
            if (!shadow.air) shadow.rise = 0;
        }
        const left = runAway(shadow, you, dt, {
            rests,
            speed: SPEED.first + SPEED.more * Math.min(5, mission.slips),
            crates,
            // They wait until you are in the same part: nobody gets lost.
            found: mission.stretch >= shadow.rest,
        });
        if (left) emit({ type: 'effect', name: 'whoosh', at: shadow });
        for (const poster of mission.posters) {
            const name = nameOf(poster);
            if (up.has(name)) continue;
            const { stretch: part, slot } = poster;
            const done =
                shadow.rest > part || (shadow.rest === part && shadow.waits);
            if (!done && away(shadow, slots[part][slot]) > 2.6) continue;
            up.add(name);
            emit({ type: 'effect', name: 'slap', at: slots[part][slot] });
        }
        walk.teach('Shift');
        if (mission.stretch === 3 && within(DEAD_END, you) && shadow.waits) {
            change(rules.loseThem(mission));
            if (!soft) dark = DARK;
            emit({ type: 'vanish' });
            emit({ type: 'say', lines: [said.gotAway] });
        }
    }
    function begin(dt: number) {
        if (waits !== undefined) {
            waits -= dt;
            if (waits > 0) return;
            waits = undefined;
            reveal = REVEAL.shown;
            emit({ type: 'effect', name: 'slap', at: shadow });
        }
        if (reveal === undefined) return;
        reveal -= dt;
        // A look over the shoulder, then they run.
        if (reveal < 1) turnTo(shadow, -Math.PI / 2, 7, dt);
        if (reveal > 0) return;
        reveal = undefined;
        change(rules.startChase(mission));
        walk.look();
    }

    const walk = createWalker<Near>({ ...map, crates }, emit, {
        at: resume(),
        solids,
        targets,
        act,
    });
    const { you } = walk;
    place();

    const partner = (): Spot | undefined => {
        if (!asking || asking === 'doubt') return;
        return isCarried(asking)
            ? people[originals[asking].to]
            : people[tellers[asking as Told].who];
    };
    const moves = () => {
        for (const who of ['hoa', 'tu', 'lan'] as const) {
            const one: Person = cast[who];
            const mad = angry?.who === who && angry.left > ANGRY - 0.9;
            one.air = mad
                ? Math.abs(Math.sin((ANGRY - angry!.left) * 10)) * 0.16
                : 0;
        }
    };

    return {
        walk,
        you,
        cast,
        shadow,
        get mission() {
            return mission;
        },
        get stage() {
            return rules.stageOf(mission);
        },
        get asking() {
            return asking;
        },
        get limit() {
            return limit;
        },
        get shower() {
            return now;
        },
        get angry() {
            return angry?.who;
        },
        get whisper() {
            return whisper;
        },
        get reading() {
            return reading;
        },
        get isOut() {
            return isOut();
        },
        /** 0 while the sign hangs on the roof, 1 when it lies in the way. */
        get sign() {
            return falls / FALL;
        },
        isUp: (poster: Poster) => up.has(nameOf(poster)),
        /** What hangs over Bu: the words, and how clear each of them is. */
        carried() {
            const load = rules.carriedBy(mission);
            if (!load) return;
            const ink = mission.again
                ? Array<number>(load.words).fill(1)
                : inkOf(mission.lost, load.words);
            let at = 0;
            return load.ids.map((id) => {
                const words = wordsOf(originals[id].line.en);
                at += words.length;
                return {
                    id,
                    done: mission.solved.includes(id),
                    words: words.map((text, i) => ({
                        text,
                        ink: ink[at - words.length + i],
                    })),
                };
            });
        },
        timed(value: boolean) {
            timed = value;
            if (!value) limit = undefined;
        },
        talks(value: boolean) {
            talks = value;
        },
        /** Somebody begins to say this. */
        hears(line: Line) {
            if (upset?.at !== line) return;
            angry = { who: upset.who, left: ANGRY };
            upset = undefined;
            emit({ type: 'angry', who: angry.who });
        },
        calm() {
            soft = true;
        },
        /** You look down the street, and somebody is there. */
        lookThere() {
            waits = 0.9;
        },
        /** The letter is in your paws. */
        readLetter() {
            letterIn = Math.min(letterIn ?? 0, 0.1);
        },
        step(keys: Input & { hold?: boolean }, dt: number) {
            const time = Math.min(dt, 0.05);
            const held =
                !!asking ||
                reading ||
                reveal !== undefined ||
                // Nobody walks away in the middle of a talk.
                askIn !== undefined ||
                over ||
                busyPaws > 0;
            busyPaws = Math.max(0, busyPaws - time);
            if (rules.stageOf(mission) !== 'done')
                mission = { ...mission, time: mission.time + time };
            walk.step(
                held
                    ? { x: 0, z: 0, run: false, jump: false, use: false }
                    : keys,
                dt,
            );
            const other = partner();
            if (other) {
                // A step to the side, or Bu's ears hide the other face.
                const spot = beside(other);
                const quick = 1 - Math.exp(-7 * time);
                you.x += (spot.x - you.x) * quick;
                you.z += (spot.z - you.z) * quick;
                const face = Math.atan2(other.x - you.x, other.z - you.z);
                you.face +=
                    Math.atan2(
                        Math.sin(face - you.face),
                        Math.cos(face - you.face),
                    ) *
                    (1 - Math.exp(-9 * time));
            }

            carry(time);
            crash();
            gossip(time);
            if (angry) {
                angry = { ...angry, left: angry.left - time };
                if (angry.left <= 0) angry = undefined;
            }
            for (const one of Object.values(cast)) {
                if (away(one, you) < 5) lookAt(one, you, time, 0.8);
                else {
                    turnTo(one, 0, 4, time);
                    stand(one, time);
                }
            }
            moves();

            if (asking && !talks) {
                const { limit: left, over: late } = count(limit, time);
                limit = left;
                if (late) hurry(asking);
            }
            if (askIn !== undefined && !talks && !asking) {
                askIn -= time;
                if (askIn <= 0) {
                    askIn = undefined;
                    const next = rules.nextOf(mission);
                    if (next) open(next);
                }
            }
            begin(time);
            if (rules.stageOf(mission) === 'chase') chase(time);
            dark = Math.max(0, dark - time);
            if (letterIn !== undefined) {
                letterIn -= time;
                if (letterIn <= 0) {
                    letterIn = undefined;
                    walk.put(RESUME.booth, Math.PI / 2);
                    reading = true;
                    emit({ type: 'letter' });
                    emit({ type: 'say', lines: [said.letter] });
                }
            }
            walk.look();
        },
        /** You have put a sentence together. */
        ask(id: QuestionId, pieces: readonly string[]) {
            const before = mission;
            const result = rules.ask(mission, id, pieces);
            const question = questions[id];
            const { right, reply, help } = result;
            const bu: Line = {
                who: 'bu',
                en: sentence(question, pieces),
                vi: right ? question.meaning : '',
            };
            change(result.mission);
            let lines: Line[] = [bu, reply];
            if (isCarried(id)) {
                const { to, from: giver, line } = originals[id];
                if (right) lines.push(...after[id]);
                else {
                    upset = { who: to, at: reply };
                    // The second time they say it again themselves.
                    if (help) lines.push(line);
                    else if (to !== 'lan') lines.push(shouts[giver]);
                }
            } else {
                // You only said one word; they say the rest.
                if (id !== 'doubt') {
                    lines = [reply];
                    if (right) lines.push(points[id as Told]);
                }
                if (mission.spread > before.spread) {
                    shown(false);
                    if (rules.meetsItself(before, mission)) lines.push(said.me);
                }
            }
            if (right) {
                asking = undefined;
                limit = undefined;
                if (id === 'left' || id === 'music') {
                    carried = 0;
                    now = 'drizzle';
                    told = { ...told, all: false };
                }
                if (id === 'secret' || id === 'deny') askIn = 0.6;
                // `lookThere` comes with the line; this is for when it does not.
                if (id === 'doubt') waits = REVEAL.most;
                nextWhisper = SPREADS * 0.7;
                searches = 0;
            }
            emit({ type: 'say', lines });
            walk.look();
            return result;
        },
        /** You point at a part of the letter. True when that is the answer. */
        point(phrase: number) {
            const { mission: next, reply } = rules.point(mission, phrase);
            if (reply) {
                emit({ type: 'say', lines: [reply] });
                return false;
            }
            reading = false;
            over = true;
            walk.put(WONDERS, Math.PI / 2);
            change(next);
            return true;
        },

        // What the street reads
        get quest() {
            const n = rules.knownOf(mission);
            return {
                en: `${QUEST.en} · ${n}/3`,
                vi: `${QUEST.vi} · ${n}/3`,
            };
        },
        get mark() {
            const stage = rules.stageOf(mission);
            const next = rules.nextOf(mission);
            const over = ({ x, z }: Spot) => ({ x, y: 1.85, z });
            if (stage === 'gate') return over(people.hoa);
            if (stage === 'carry' && isCarried(next))
                return over(people[originals[next].to]);
            if (stage === 'poster') return over(POSTER);
            if (stage === 'card') return { ...CARD, y: 0.9 };
            if (stage !== 'trace' || !next || next === 'doubt') return;
            // Who it is was said in English: that is for you to find out first.
            return next === 'rumour' || searches > SEARCH
                ? over(people[tellers[next as Told].who])
                : undefined;
        },
        get goal() {
            const stage = rules.stageOf(mission);
            const next = rules.nextOf(mission);
            if (stage === 'done') return;
            if (asking) return isCarried(asking) ? goals.tell : goals.word;
            if (stage === 'carry')
                return goals[next === 'bed' ? 'tell' : (next as 'left')];
            return goals[stage];
        },
        get busy() {
            return !!asking || reading || reveal !== undefined || over;
        },
        get done() {
            return rules.stageOf(mission) === 'done';
        },
        get isNew() {
            return !mission.met;
        },
        get shot(): Shot {
            if (over) return { still: THEATRE };
            if (reveal !== undefined) return { still: THERE };
            const other = partner();
            if (other) return { still: besides(other) };
            const { x, z, face, speed } = you;
            if (BEHIND.some((area) => within(area, you))) {
                // It follows a little late, so it looks a little ahead.
                const ahead = z + Math.cos(face) * speed * 0.4;
                return {
                    still: {
                        from: { x: x - 0.6, y: 11.5, z: ahead + 6 },
                        at: { x, y: 0.4, z: ahead - 0.8 },
                    },
                };
            }
            return { zoom: rules.stageOf(mission) === 'chase' ? 1.1 : 1 };
        },
        get sky() {
            if (dark > 0) return { mood: BLACK };
            return rules.carriedBy(mission) && now === 'pour' && !soft
                ? { mood: POURS }
                : undefined;
        },
        get tune() {
            return rules.stageOf(mission) === 'chase' ? 'sneak' : undefined;
        },
        nudge() {
            const stage = rules.stageOf(mission);
            if (stage === 'gate') return nudges.gate;
            if (stage === 'carry') return nudges.roofs;
            if (stage === 'poster') return nudges.poster;
            if (stage === 'trace') {
                const next = rules.nextOf(mission);
                return next === 'claim'
                    ? points.rumour
                    : next === 'deny'
                      ? points.claim
                      : undefined;
            }
            return stage === 'chase'
                ? nudges.chase
                : stage === 'card'
                  ? nudges.card
                  : undefined;
        },
        /** The words you carry, and where to go next: to understand them is the game. */
        hidesMeaning(line: Line) {
            const own = Object.entries(originals).find(
                ([, each]) => each.line === line,
            );
            if (own) return !mission.solved.includes(own[0] as QuestionId);
            if (line === points.rumour)
                return !mission.solved.includes('claim');
            return line === points.claim && !mission.solved.includes('deny');
        },
        save: () => rules.save(mission),
        probe: () => ({
            mission,
            stage: rules.stageOf(mission),
            asking,
            limit,
            shower: now,
            dry: isDry(you),
            shadow: [shadow.x, shadow.z, shadow.rest, shadow.waits],
            up: [...up],
            reading,
            talks,
        }),
    };

    /** The time is up: they get impatient, and the rumour does not wait either. */
    function hurry(id: QuestionId) {
        if (!isCarried(id)) {
            emit({ type: 'effect', name: 'rumble', at: you });
            believe();
            return;
        }
        const load = rules.carriedBy(mission)!;
        if (!mission.again)
            change({
                ...mission,
                lost: Math.min(load.words, mission.lost + 2),
            });
        const { to } = originals[id];
        angry = { who: to, left: ANGRY };
        emit({ type: 'angry', who: to });
        emit({ type: 'say', lines: [hurries[to]] });
    }
}

/** What is said when you have told it right: thanks, and the next thing to carry. */
const after: Record<Exclude<QuestionId, TracedId>, readonly Line[]> = {
    left: [said.back, originals.music.line],
    music: [
        said.peace,
        said.both,
        originals.secret.line,
        said.also,
        originals.bed.line,
    ],
    secret: [said.what],
    bed: [said.bedtime, said.calls],
};
