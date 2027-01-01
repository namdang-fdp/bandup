/** The boss, frame by frame: four rounds with a tree that cannot decide, and a flower. */
import { ease } from '@/features/town/engine/player';
import type { Line, Text } from '../../../data/types';
import type { Run, Target } from '../../../street/chapter';
import { lookAt, person } from '../../../street/engine/person';
import { createWalker } from '../../../street/engine/walker';
import type { Spot } from '../../../street/logic/spot';
import { createHand, STILL, type Event, type Keys } from '../kit/hand';
import { bu } from '../kit/lines';
import type { FormId } from '../place/forms';
import type { TreeMood } from '../place/maybe-tree';
import { SKIES } from '../place/skies';
import { KNOTS, TREE } from '../place/spots';
import {
    edgesOf,
    isSafe,
    LEVELS,
    nextTile,
    onRoot,
    tileAt,
    tileOf,
} from './arena';
import { SHIELDS, STEPS, store, type Game } from './game';
import { map, START } from './map';
import {
    climbs,
    dangers,
    goals,
    heard,
    hints,
    partOf,
    quest,
    regret,
    said,
    topics,
    type Round,
    type TopicId,
} from './talk';

/**
 * `rules`: what the next round wants. `hear`: a sentence, and the seconds after it. `strike`: it
 * happens. `ask`: you answer. `storm`: leaves come down, and you hide. `lost`: no shield left.
 * `drill`: three exercises. `end`: the flower opens.
 */
export type Phase =
    | 'talk'
    | 'rules'
    | 'hear'
    | 'strike'
    | 'ask'
    | 'storm'
    | 'lost'
    | 'drill'
    | 'end';
/** How the last minutes go. */
export type Act = 'story' | 'bloom' | 'friends' | 'ticket' | 'old' | 'bus';

/** Seconds from the end of a sentence until it comes true: longer the second time. */
const BEFORE = { first: 4, again: 6.5, calm: 12 };
/** Seconds between two falls of nuts on the branches. */
const NUTS = 6.5;
const FALLS = 0.9;
/** Seconds you have to get to a root, and how long the leaves come down. */
const WARNS = 3.4;
const POURS = 1.5;
/** In round 4: so long you may think before the tree gets restless. */
const RESTLESS = 12;
const TALKS: Spot = { x: TREE.x, z: -155.6 };

export const PEOPLE = {
    duy: { x: 54.6, z: -153.6, face: 0.5 },
    lam: { x: 52.6, z: -155, face: 0.6 },
    pip: { x: 62.4, z: -153.4, face: -0.5 },
    bay: { x: 65, z: -154.6, face: -0.6 },
} as const;

export function createRun(
    start: Game,
    emit: (event: Event) => void,
    random: () => number = Math.random,
) {
    const hand = createHand(start, store.save, emit);
    const game = () => hand.game;
    let phase: Phase = 'talk';
    /** Seconds of this phase. */
    let time = 0;
    let wait = 0;
    let again = false;
    /** What comes down right now: the next sentence may be on its way already. */
    let coming: (typeof dangers)[number]['id'] | undefined;
    /** Somebody was hit a moment ago. */
    let hurt = 9;
    let hitBy: 'nuts' | 'leaves' | undefined;
    /* Round 2 */
    let level = start.round === 2 ? Math.min(start.step, 2) : 0;
    let slips = 0;
    let bright = 1;
    /** Where nothing fell the last time. */
    let spared = 1;
    let falling = NUTS + 2;
    let fell = 9;
    let form: { id: FormId; part: number } | undefined;
    /* Round 4 */
    let idle = 0;
    let act: Act | undefined;
    const people = {
        duy: person(PEOPLE.duy),
        lam: person(PEOPLE.lam),
        pip: person(PEOPLE.pip),
        bay: person(PEOPLE.bay),
    };

    const walk = createWalker<Target>(map, emit, {
        at: start.met ? { ...TALKS } : START,
    });
    const { you } = walk;
    you.face = Math.PI;

    function go(to: Phase) {
        phase = to;
        time = 0;
        emit({ type: 'changed' });
    }
    const round = () => game().round;

    /* Shields */

    /** True when that was the last one. */
    function hit(by: 'nuts' | 'leaves'): boolean {
        hurt = 0;
        hitBy = by;
        hand.effect('hurt', you);
        emit({ type: 'shock' });
        const shields = Math.max(0, game().shields - 1);
        hand.change({ shields });
        if (shields) return false;
        hand.drop();
        hand.change({ lost: true });
        go('lost');
        hand.say([said.later]);
        hand.then(
            () => {
                go('drill');
                hand.hint(hints.lost);
            },
            { least: 1.6 },
        );
        return true;
    }

    /* From round to round */

    function begin() {
        level = 0;
        again = false;
        form = undefined;
        if (round() === 2) {
            level = game().step;
            walk.put(tileAt(level, 1), Math.PI);
        } else if (round() !== 1) walk.put(TALKS, Math.PI);
        go('rules');
    }
    /** The card is read. */
    function ready() {
        if (phase !== 'rules') return;
        const now = round();
        if (now === 1) return tell();
        if (now === 2) return climb();
        if (now === 3) {
            if (game().step) return listen();
            go('talk');
            hand.say([said.afraid]);
            return hand.then(sorry);
        }
        if (game().topic) return part();
        go('talk');
        hand.say([said.tell]);
        hand.then(() => go('ask'));
    }
    function next(hint: Text) {
        const now = round();
        hand.change({ round: (now + 1) as Round, step: 0 });
        go('talk');
        hand.then(
            () => {
                hand.hint(hint);
                begin();
            },
            { least: 2.6 },
        );
    }

    /* 1. It says what comes, and then it comes */

    function tell() {
        go('hear');
        wait = again ? BEFORE.again : hand.timed ? BEFORE.first : BEFORE.calm;
        hand.say([dangers[game().step].line]);
    }
    function strike() {
        const danger = dangers[game().step];
        coming = danger.id;
        go('strike');
        hand.effect(
            { nuts: 'nuts', flood: 'leaves', wind: 'gust' }[danger.id],
            you,
        );
        const safe = isSafe(danger.id, you);
        hand.mark(`danger ${danger.id}`, safe, safe ? danger.why : danger.no);
        if (!safe) {
            again = true;
            if (hit(danger.id === 'nuts' ? 'nuts' : 'leaves')) return;
            return hand.then(tell, { least: 4 });
        }
        again = false;
        const step = game().step + 1;
        if (step === STEPS[1])
            // You still see what has just happened.
            return hand.then(() => next(hints.dodged), { least: 2.6 });
        hand.change({ step });
        hand.then(tell, { least: 3.6 });
    }

    /* 2. Up, on what you imagine */

    function climb() {
        const { step } = game();
        go('ask');
        falling = NUTS + 2;
        hand.ask(climbs[step], {
            first: true,
            right() {
                const id = step ? 'tail' : 'light';
                form = { id, part: 1 };
                hand.effect('magic', you);
                go('talk');
                hand.then(
                    () => {
                        level = step + 1;
                        hand.effect('hop', you);
                        if (level === STEPS[2])
                            // A look at the flower, from very near
                            return hand.then(() => next(hints.top), {
                                least: 2.6,
                            });
                        hand.change({ step: level });
                        hand.then(climb, { least: 1.8 });
                    },
                    { least: 1.2 },
                );
            },
            wrong() {
                // Down one branch, and up again
                form = { id: step ? 'tail' : 'light', part: 0.5 };
                slips = 1.5;
                hand.effect('fizz', you);
                hit('leaves');
            },
        });
    }
    function branches(keys: Keys, dt: number) {
        walk.step({ ...keys, z: 0, jump: false }, dt);
        const { from, to } = edgesOf(Math.min(level, 2));
        you.x = Math.max(from, Math.min(to, you.x));
        slips = Math.max(0, slips - dt);
        const at = LEVELS[slips > 0 ? Math.max(0, level - 1) : level];
        you.z += (at.z - you.z) * ease(6, dt);
        height += (at.y - height) * ease(slips > 0 ? 4 : 5, dt);
        you.y = height;
        if (form && phase === 'ask')
            form =
                form.part > 0.02
                    ? { ...form, part: form.part - dt * 0.8 }
                    : undefined;
        fell += dt;
        if (phase !== 'ask' || !hand.timed || hand.talks) return;
        falling -= dt;
        if (falling > 0) return;
        falling = NUTS;
        fell = 0;
        hand.effect('nuts', you);
        const safe = tileOf(level, you.x) === bright;
        spared = bright;
        bright = nextTile(bright, random);
        if (safe) return;
        hand.hint(hints.nut);
        hit('nuts');
    }
    let height: number = LEVELS[level].y;

    /* 3. What it is sorry about */

    function sorry() {
        go('ask');
        hand.ask(regret, {
            first: true,
            right() {
                hand.change({ step: 1 });
                go('talk');
                hand.then(listen);
            },
            wrong: () => storm(sorry),
        });
    }
    function listen() {
        go('talk');
        hand.say([said.summer]);
        hand.then(() => go('ask'));
    }
    /** One of three sentences about what you have just heard. */
    function understand(option: number) {
        if (phase !== 'ask' || round() !== 3 || game().step !== 1) return;
        const right = option === heard.right;
        hand.mark('heard', right, right ? heard.why : heard.no);
        if (right) return next(hints.sorry);
        storm(listen);
    }

    /* A mistake makes it nervous, and leaves come down */

    function storm(after: () => void) {
        hand.drop();
        go('storm');
        hand.effect('creak', TREE);
        back = after;
        poured = false;
    }
    let back: (() => void) | undefined;
    let poured = false;
    function leaves(keys: Keys, dt: number) {
        walk.step(keys, dt);
        if (time < WARNS) return;
        if (!poured) {
            poured = true;
            hand.effect('leaves', you);
            if (!onRoot(you)) {
                if (hit('leaves')) return;
                hand.hint(hints.hit);
            }
        }
        if (time < WARNS + POURS) return;
        const after = back;
        back = undefined;
        walk.put(TALKS, Math.PI);
        emit({ type: 'cut' });
        after?.();
    }

    /* 4. Five sentences */

    function choose(topic: TopicId) {
        if (round() !== 4 || game().topic) return;
        hand.change({ topic });
        part();
    }
    function part() {
        idle = 0;
        go('ask');
    }
    /** You say one of the two sentences. Returns whether it goes on with the story. */
    function speak(option: number): boolean | undefined {
        const { topic, step } = game();
        if (phase !== 'ask' || round() !== 4 || !topic) return;
        const { at, right, wrong, why } = partOf(topic, step);
        const good = option === at;
        hand.mark(`story ${step + 1}`, good, why);
        const line: Line = good
            ? { who: 'bu', ...right }
            : { who: 'bu', en: wrong, vi: '' };
        hand.say([line]);
        if (!good) {
            storm(part);
            return false;
        }
        hand.effect('bloom', TREE);
        hand.change({ step: step + 1 });
        go('talk');
        if (step + 1 < STEPS[4]) hand.then(part, { least: 1.2 });
        else
            hand.then(
                () => {
                    hand.change({ open: true });
                    finale();
                },
                { least: 1.2 },
            );
        return true;
    }

    /* And then it blooms */

    function play(to: Act, lines: readonly Line[], after: () => void) {
        act = to;
        emit({ type: 'changed' });
        hand.say(lines);
        hand.then(after, { least: 1, most: 20 + lines.length * 8 });
    }
    function finale() {
        go('end');
        walk.put({ x: TREE.x, z: -154 }, Math.PI);
        const { topic } = game();
        const story = topics[topic ?? 'trip'].parts.map(({ right }): Line => ({
            who: 'bu',
            ...right,
        }));
        play('story', story, () => {
            hand.effect('bloom', TREE);
            hand.effect('birds', TREE);
            act = 'bloom';
            emit({ type: 'changed' });
            // First you see it open, without words in front of it.
            hand.then(() => play('bloom', [said.bloom], friends), {
                least: 2.4,
            });
        });
    }
    function friends() {
        play('friends', [said.decided, said.paths], () =>
            play('ticket', [said.traveller], () =>
                play('old', [said.old], () => {
                    hand.effect('bus', you);
                    play('bus', [said.letters], close);
                }),
            ),
        );
    }
    function close() {
        if (game().end) return;
        hand.change({ end: true });
        emit({ type: 'over' });
    }

    /* The page was loaded, or loaded again */
    if (start.end) {
        phase = 'end';
        act = 'bus';
    } else if (start.open) hand.then(finale, { least: 0.3 });
    else if (start.lost) phase = 'drill';
    else if (start.met) begin();
    // What it thinks about is told in the film.
    else
        hand.then(
            () => {
                hand.change({ met: true });
                begin();
            },
            { least: 0.8 },
        );

    return {
        walk,
        you,
        hand,
        people,
        get game() {
            return game();
        },
        get phase() {
            return phase;
        },
        get act() {
            return act;
        },
        ready,
        /** The three exercises are done: the same round, with new shields. */
        practised() {
            if (phase !== 'drill') return;
            hand.change({ lost: false, shields: SHIELDS });
            begin();
        },
        drilled(id: string, right: boolean, why: string) {
            hand.mark(`drill ${id}`, right, { en: why, vi: why });
        },
        understand,
        choose,
        speak,
        skip: close,
        /** From 1 to 0: how long until the sentence comes true. */
        get left() {
            if (phase !== 'hear') return 0;
            const all = again
                ? BEFORE.again
                : hand.timed
                  ? BEFORE.first
                  : BEFORE.calm;
            return Math.max(0, wait / all);
        },
        get danger() {
            if (phase === 'strike') return coming;
            return round() === 1 && phase === 'hear'
                ? dangers[game().step]?.id
                : undefined;
        },
        get time() {
            return time;
        },
        get hurt() {
            return { since: hurt, by: hitBy };
        },
        get level() {
            return round() === 2 ||
                (round() === 3 &&
                    phase === 'talk' &&
                    !game().step &&
                    height > 0.5)
                ? level
                : undefined;
        },
        /** The tile that nothing falls on, and how near the next fall is, from 0 to 1. */
        get bright() {
            return round() === 2 && phase === 'ask' ? bright : undefined;
        },
        get falling() {
            return 1 - falling / NUTS;
        },
        get spared() {
            return spared;
        },
        /** Seconds since nuts came down. */
        get fell() {
            return fell < FALLS ? fell / FALLS : undefined;
        },
        get form() {
            return form;
        },
        /** Seconds since you should have said something. */
        get restless() {
            return round() === 4 && phase === 'ask' && idle > RESTLESS;
        },
        /** How far the flower is open. */
        get bloom() {
            const { step } = game();
            if (act)
                return act === 'story' ? 0.8 + Math.min(0.2, time * 0.01) : 1;
            if (round() < 4 || phase === 'lost') return 0;
            return Math.max(0, step * 0.16 - (phase === 'storm' ? 0.1 : 0));
        },
        get mood(): TreeMood {
            if (act && act !== 'story') return 'happy';
            if (phase === 'storm' || phase === 'strike') return 'surprised';
            return 'confused';
        },
        timed: (on: boolean) => hand.setTimed(on),
        talks: (on: boolean) => hand.speaks(on),
        step(keys: Keys, dt: number) {
            const moment = Math.min(dt, 0.05);
            hand.step(moment);
            time += moment;
            hurt += moment;
            for (const who of Object.values(people)) lookAt(who, you, moment);
            const now = round();
            const climbing =
                now === 2 &&
                phase !== 'rules' &&
                phase !== 'drill' &&
                phase !== 'lost';
            if (climbing) branches(keys, moment);
            else if (phase === 'hear') {
                walk.step(keys, moment);
                if (!hand.talks) wait -= moment;
                if (wait <= 0) strike();
            } else if (phase === 'strike') walk.step(keys, moment);
            else if (phase === 'storm') leaves(keys, moment);
            else {
                walk.step(STILL, moment);
                if (now === 2) {
                    you.y = height;
                    you.z = LEVELS[level].z;
                }
            }
            if (phase === 'ask' && now === 4 && game().topic && !hand.talks) {
                const before = idle;
                if (hand.timed) idle += moment;
                if (before <= RESTLESS && idle > RESTLESS) {
                    hand.hint(hints.slow);
                    hand.effect('leaves', TREE);
                }
            }
            walk.look();
        },

        get goal() {
            const { step, topic, end } = game();
            if (end || act) return;
            if (phase === 'drill' || phase === 'lost') return goals.practice;
            if (phase === 'storm') return goals.hide;
            if (!game().met || round() === 1) return goals.listen(step);
            if (round() === 2) return goals.climb(step);
            if (round() === 3) return goals.sorry(step);
            return topic ? goals.story(step) : goals.topic;
        },
        quest,
        get mark() {
            if (phase !== 'storm' || poured) return;
            const near = you.x < TREE.x ? KNOTS[0] : KNOTS[1];
            return { ...near, y: 1.1 };
        },
        get busy() {
            return ['rules', 'ask', 'drill', 'lost', 'end'].includes(phase);
        },
        get done() {
            return game().end;
        },
        get isNew() {
            return !game().met;
        },
        get shot(): Run['shot'] {
            const view = (
                from: [number, number, number],
                at: [number, number, number],
            ) => ({
                still: {
                    from: { x: from[0], y: from[1], z: from[2] },
                    at: { x: at[0], y: at[1], z: at[2] },
                },
            });
            if (act === 'story' || act === 'bloom')
                return view([61.4, 5.4, -140.6], [59, 4.4, -161]);
            if (act) return view([60.6, 4.6, -142.4], [59, 1.5, -156]);
            if (round() === 2 && phase !== 'drill')
                return view(
                    [68.4 - level * 1.2, 7.4 + level * 1.4, -146.4],
                    [66.2 - level * 1.4, 0.2 + level * 1.6, -159],
                );
            if (round() === 4)
                return view([61.4, 7.6, -139.6], [59, 1.6, -158.6]);
            return view([61.8, 10.6, -138.6], [59, 2.1, -156.8]);
        },
        get pose() {
            return {
                shows:
                    act === 'ticket' || act === 'old'
                        ? { x: TREE.x, z: -140 }
                        : undefined,
            };
        },
        get sky() {
            return act && act !== 'story' ? SKIES.bloom : SKIES.sunset;
        },
        get tune() {
            if (act) return act === 'bus' ? 'forest' : 'flower';
            if (phase === 'lost') return undefined;
            return round() === 1 || round() === 2 || phase === 'storm'
                ? 'past'
                : 'maybe';
        },
        nudge: () =>
            phase === 'ask' && round() === 4
                ? bu('Which one goes on?', 'Câu nào kể tiếp được ta?')
                : undefined,
        hidesMeaning(line: Line) {
            const i = dangers.findIndex((each) => each.line.en === line.en);
            if (i >= 0) return round() === 1 && game().step <= i;
            return line.en === said.summer.en && round() === 3;
        },
        things: () => [],
        save: hand.save,
        probe: () => ({
            game: game(),
            phase,
            act,
            asking: hand.asking?.id,
            talks: hand.talks,
            waits: hand.waits,
            note: hand.note,
            time,
            wait,
            level,
            bright,
            falling,
            y: you.y,
        }),
    };
}
export type TreeRun = ReturnType<typeof createRun>;
