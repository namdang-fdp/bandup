/** Chapter 3, frame by frame: back along the chain of causes, and then a race to stop it. */
import type { Input } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Line, Text } from '../../../../data/types';
import type {
    Point,
    Run,
    StreetEvent,
    Target,
} from '../../../../street/chapter';
import {
    lookAt,
    person,
    stand,
    walkTo,
    type Person,
} from '../../../../street/engine/person';
import { createWalker } from '../../../../street/engine/walker';
import { away, type Spot } from '../../../../street/logic/spot';
import { createWait } from '../../../../street/play-boss/engine/part';
import { createAsking, type Asking } from '../../place/engine/asking';
import type { TrainLook } from '../../place/engine/look';
import { closeUp } from '../../place/engine/view';
import type { Seen } from '../../place/components/riders';
import {
    AN,
    BEGIN,
    BOX,
    CLOCK,
    HANDLE,
    HOURGLASS,
    KHOA,
    QUANG,
    TABLES,
    VY,
} from '../../place/map';
import { trainMap } from '../../place/carriages';
import { SKIES } from '../../place/sky';
import { kitchenware } from '../../place/things';
import { miss } from '../../play-1/logic/game';
import {
    blocks,
    chances,
    LINKS,
    quest,
    read,
    said,
    thoughts,
    tracing,
    waiting,
    type Chance,
    type Moment,
} from '../data/talk';
import {
    afterMiss,
    linked,
    LOST,
    SECONDS,
    SLIDERS,
    sliderAt,
    store,
    TROLLEY,
    type Chain,
} from '../logic/game';

export type Keys = Input & { hold?: boolean };
type Who = 'quang' | 'khoa' | 'an' | 'vy';
export const map = trainMap({ add: kitchenware() });

const WEST = -Math.PI / 2;
/** Where the race begins. */
const START = { x: 47.4, z: 0.3, face: WEST };
export const SCREW: Point = { x: TABLES[1].x + 0.1, z: -0.5, y: 0.2 };
/** Where the papers are. */
export const PAPERS: readonly Point[] = [
    { x: HANDLE.x - 0.6, z: -1.5, y: 1.25 },
    { x: AN.x - 0.75, z: -1.3, y: 0.75 },
    { x: TABLES[1].x, z: -1, y: 1 },
    { x: TABLES[2].x, z: 0.8, y: 0.3 },
    { x: CLOCK.x + 0.6, z: -1.5, y: 1.1 },
];
/** In the door, until you have answered. */
const DOORS: Record<'vy' | 'khoa', { x: number; aside: Spot }> = {
    vy: { x: 39.7, aside: { x: 38.9, z: 1.5 } },
    khoa: { x: 29.9, aside: { x: 28.9, z: 1.2 } },
};
/** Pebble does not like soup under his feet. */
const CRAWL: readonly Spot[] = [
    { x: 17.4, z: -0.5 },
    { x: 16, z: 0.5 },
    { x: 14.8, z: 1.1 },
];

/** What each thing of the chain looked like, and where. */
const LOOKS: Record<Moment, { at: Point; far: number; seconds: number }> = {
    stop: { at: { x: 8.4, y: 1, z: -1 }, far: 6.4, seconds: 1.7 },
    pull: { at: { x: HANDLE.x - 0.3, y: 1, z: -1.3 }, far: 5, seconds: 2.4 },
    lost: { at: { x: 17, y: 0.6, z: -0.8 }, far: 5.6, seconds: 2.4 },
    box: { at: { x: 17.6, y: 0.5, z: -0.8 }, far: 5.4, seconds: 1.8 },
    drop: { at: { x: 23.8, y: 0.8, z: -0.6 }, far: 6.2, seconds: 2.4 },
    slip: { at: { x: 24.4, y: 0.7, z: -0.6 }, far: 5, seconds: 2.4 },
    open: { at: { x: CLOCK.x, y: 1.4, z: CLOCK.z }, far: 4.6, seconds: 2.6 },
};
const SOUNDS: Record<Moment, string> = {
    stop: 'brake',
    pull: 'thud',
    lost: 'tread1',
    box: 'tip',
    drop: 'slip',
    slip: 'slip',
    open: 'cluck',
};
/** One picture of what happened, in its order. */
type Reel = {
    shots: readonly {
        moment: Moment;
        kind: 'past' | 'mad' | 'frozen' | 'now';
    }[];
    at: number;
    left: number;
    /** Everything runs back before the second picture. */
    back: number;
    was: Spot & { face: number };
    then?: () => void;
};
/** What happens when nobody pulls the handle. */
export type Party =
    'soup' | 'eaten' | 'clock' | 'sand' | 'back' | 'welcome' | 'again';

export type Near = Target & { kind: 'paper' | 'chance' | 'grab' };
export type Event =
    | StreetEvent
    | { type: 'note'; n: number }
    | { type: 'hurry' }
    | { type: 'tune' }
    | { type: 'over' };

export function createRun(start: Chain, emit: (event: Event) => void) {
    let game = start;
    let talks = false;
    let timed = true;
    let reads = false;
    let reel: Reel | undefined;
    let party: Party | undefined;
    /** Of the race. */
    let chance: Chance = 'screw';
    let left = SECONDS.screw;
    let passed: ('vy' | 'khoa')[] = [];
    let stun = 0;
    let safe = 0;
    let carries = false;
    let ends = false;
    let sand = 0;
    let minutes = 40;
    const pebble = { x: BOX.x, z: -1, face: WEST, point: 0 };
    const wait = createWait(() => talks);
    let then: (() => void) | undefined;
    const after = (most: number, next: () => void, least = 0.4) => {
        then = next;
        wait.for(most, least);
    };
    const people: Record<Who, Person> = {
        quang: person(QUANG),
        khoa: person({ ...KHOA, z: -1.36 }),
        an: person({ ...AN, z: -1.36 }),
        vy: person(VY),
    };
    const put = (who: Who, at: Spot & { face: number }) =>
        Object.assign(people[who], person(at));
    const change = (to: Chain) => {
        game = to;
        emit({ type: 'mission' });
    };
    const say = (...lines: readonly Line[]) => emit({ type: 'say', lines });
    const effect = (name: string, at: Spot = you) =>
        emit({ type: 'effect', name, at });
    const asking = createAsking({
        emit,
        missed: () => game.missed,
        onMiss: (id) => change(miss(game, id)),
    });
    const isRacing = () => game.stage === 'race' && !ends;

    const walk = createWalker<Near>(map, emit, {
        at: BEGIN,
        solids: () => {
            const list: Box[] = [];
            if (!isRacing() || chance !== 'screw') return list;
            if (you.air < 0.26) list.push([...TROLLEY.box]);
            for (const who of ['vy', 'khoa'] as const)
                if (!passed.includes(who)) {
                    const { x } = DOORS[who];
                    list.push([x - 0.3, x + 0.3, -2.2, 2.2, 2]);
                }
            return list;
        },
        *targets(): Generator<Near> {
            if (asking.on || reads || reel || party) return;
            const paper = game.stage === 'trace' && PAPERS[game.links];
            if (paper)
                yield {
                    kind: 'paper',
                    ...paper,
                    z: paper.z > 0 ? paper.z - 0.2 : paper.z + 0.35,
                    y: paper.y + 0.4,
                    word: read,
                    tells: true,
                };
            if (!isRacing()) return;
            const at = spotOf();
            yield {
                kind: chance === 'an' && !carries ? 'grab' : 'chance',
                ...at,
                word:
                    chance === 'an' && !carries
                        ? chances.pebble.word
                        : chances[chance].word,
                tells: true,
            };
        },
        act(near) {
            if (near.kind === 'paper') {
                reads = true;
                effect('page');
                emit({ type: 'tune' });
            } else if (near.kind === 'grab') {
                carries = true;
                effect('coin');
                emit({ type: 'tune' });
            } else win();
        },
    });
    const { you } = walk;
    you.face = BEGIN.face;

    /** What you have to reach now. */
    function spotOf(): Point {
        if (chance === 'screw') return { ...SCREW, y: 0.6 };
        if (chance === 'pot') return { x: 24, z: -0.1, y: 1.3 };
        if (chance === 'box') return { x: BOX.x, z: -1.1, y: 1 };
        if (chance === 'an' && carries)
            return { x: people.an.x, z: people.an.z, y: 1.7 };
        return { x: pebble.x, z: pebble.z, y: 0.6 };
    }

    /** Pictures of what happened, one after the other. */
    function show(shots: Reel['shots'], next?: () => void) {
        const { x, z, face } = you;
        reel = {
            shots,
            at: 0,
            left: 0,
            back: 0,
            was: { x, z, face },
            then: next,
        };
        frame(reel);
    }
    function frame(to: Reel) {
        const { moment } = to.shots[to.at];
        const { at, seconds } = LOOKS[moment];
        to.left = seconds;
        // Out of the picture, but near enough to see it.
        walk.put({ x: at.x - 2.9, z: 0.2 }, Math.PI / 2);
        effect(SOUNDS[moment], at);
        if (moment === 'stop') effect('slam', at);
        emit({ type: 'tune' });
    }
    function turn(time: number) {
        if (!reel) return;
        if (reel.back > 0) {
            reel.back -= time;
            if (reel.back <= 0) frame(reel);
            return;
        }
        reel.left -= time;
        if (reel.left > 0) return;
        reel.at++;
        const shot = reel.shots[reel.at];
        if (shot) {
            if (shot.kind === 'past') {
                reel.back = 1.1;
                effect('back');
                emit({ type: 'tune' });
            } else frame(reel);
            return;
        }
        const { was, then: next } = reel;
        reel = undefined;
        walk.put(was, was.face);
        emit({ type: 'tune' });
        next?.();
    }

    /** The paper is read: now say what was before. */
    function close() {
        if (!reads) return;
        reads = false;
        asking.hush();
        effect('page');
        const link = LINKS[game.links];
        asking.question(link.ask, () => {
            const n = game.links;
            emit({ type: 'note', n });
            after(
                6,
                () =>
                    show(
                        [
                            { moment: link.effect, kind: 'now' },
                            { moment: link.cause, kind: 'past' },
                        ],
                        () => {
                            change(linked(game));
                            set();
                            if (link.after) say(link.after);
                            after(9, () => {
                                asking.why(link.next, undefined, 15);
                                if (game.stage === 'race')
                                    after(6, () => race(), 5);
                            });
                        },
                    ),
                1.2,
            );
        });
    }
    /** After a wrong sentence you see what you have said. */
    function answer(pieces: readonly string[]) {
        const link = LINKS[game.links];
        const result = asking.answer(pieces);
        if (!result || result.right) return result;
        const slip = link.ask.slips.find(({ pieces: own }) =>
            own?.some((each) => each.join() === pieces.join()),
        );
        if (slip?.line === said.backwards)
            show([
                { moment: link.effect, kind: 'mad' },
                { moment: link.cause, kind: 'mad' },
            ]);
        else if (slip) show([{ moment: link.cause, kind: 'frozen' }]);
        return result;
    }

    /** For the panels: the same, and what comes of a wrong answer here. */
    const panel: Asking = Object.create(asking, {
        answer: { value: answer },
        say: {
            value(index: number) {
                const result = asking.say(index);
                if (result && !result.right && timed)
                    left = Math.max(3, left - LOST);
                return result;
            },
        },
    });

    /** Where everybody is, for the link you look at now. */
    function set() {
        const { links, stage } = game;
        if (stage !== 'trace') return;
        minutes = [40, 25, 22, 20, 19][links];
        put(
            'an',
            links
                ? { ...AN, z: -1.36 }
                : { x: HANDLE.x + 0.45, z: -1.1, face: 0.3 },
        );
        put(
            'vy',
            links < 4 && links > 1
                ? { x: 22.9, z: -0.3, face: 0.7 }
                : { ...VY },
        );
        put(
            'khoa',
            links > 2 ? { x: 25.1, z: 0.9, face: -2.6 } : { ...KHOA, z: -1.36 },
        );
    }
    function race(why: Text = thoughts.race) {
        ends = false;
        chance = 'screw';
        left = SECONDS.screw;
        passed = [];
        carries = false;
        stun = safe = 0;
        Object.assign(pebble, { x: BOX.x, z: -1, point: 0 });
        put('vy', { x: DOORS.vy.x, z: 0, face: Math.PI / 2 });
        put('khoa', { x: DOORS.khoa.x, z: 0, face: Math.PI / 2 });
        put('an', { ...AN, z: -1.36 });
        put('quang', QUANG);
        walk.put(START, START.face);
        effect('whistle');
        asking.why(why, undefined, 12);
        emit({ type: 'tune' });
    }
    function late() {
        const now = chances[chance];
        const next = afterMiss(chance);
        effect('bump');
        show([{ moment: now.moment, kind: 'now' }], () => {
            asking.why(now.missed, undefined, 10);
            if (!next) {
                show([{ moment: 'stop', kind: 'now' }], () => race(now.missed));
                return;
            }
            chance = next;
            left = SECONDS[next];
            if (next === 'pot') put('vy', { x: 24.7, z: -0.5, face: -0.5 });
            if (next === 'pebble') Object.assign(pebble, CRAWL[0]);
            if (next === 'an') {
                Object.assign(pebble, { x: 6.9, z: 0.9 });
                put('an', { x: 16.5, z: 0, face: WEST });
            }
            emit({ type: 'hurry' });
        });
    }
    function win() {
        ends = true;
        effect('coin');
        asking.why(chances[chance].won, true, 10);
        if (chance === 'screw') say(said.screw);
        if (chance === 'pebble' || chance === 'an') carries = true;
        change({ ...game, won: chance });
        after(
            7,
            () => {
                change({ ...game, stage: 'party' });
                begin('soup');
            },
            3.2,
        );
    }

    const PARTY: Record<Party, () => void> = {
        soup() {
            minutes = 38;
            put('vy', { x: 23.7, z: -0.35, face: 0.5 });
            put('an', { x: 25.4, z: -0.5, face: -0.2 });
            put('khoa', { x: 22.5, z: 0.5, face: 0.9 });
            put('quang', { x: 27.4, z: -0.3, face: -0.7 });
            walk.put({ x: 24.6, z: 0.8 }, -2.9);
            say(said.soup);
            after(7, () => begin('eaten'), 2.6);
        },
        eaten() {
            say(said.eaten);
            after(7, () => begin('clock'), 2.6);
        },
        clock() {
            minutes = 39;
            say(said.did);
            after(
                9,
                () => {
                    effect('cheer');
                    after(3, () => begin('sand'), 2.4);
                },
                5,
            );
        },
        sand() {
            effect('flip', HOURGLASS);
            after(
                3,
                () => {
                    say(said.sand);
                    after(7, () => begin('back'), 2.4);
                },
                2,
            );
        },
        back() {
            effect('back');
            after(3, () => begin('welcome'), 2.6);
        },
        welcome() {
            minutes = 0;
            sand = 0;
            put('quang', { x: 3.1, z: 0.3, face: -1.1 });
            walk.put(BEGIN, 1.3);
            effect('whistle');
            say(said.welcome);
            after(8, () => begin('again'), 2.8);
        },
        again() {
            say(said.again);
            after(
                9,
                () => {
                    change({ ...game, stage: 'done' });
                    emit({ type: 'over' });
                },
                3,
            );
        },
    };
    function begin(to: Party) {
        party = to;
        PARTY[to]();
        emit({ type: 'tune' });
    }

    set();
    if (game.stage === 'trace') {
        const last = PAPERS[game.links - 1];
        if (last) walk.put({ x: last.x, z: 0.2 }, BEGIN.face);
        else asking.why(thoughts.start, undefined, 22);
    }
    if (game.stage === 'race') race();
    if (game.stage === 'party') begin('soup');
    if (game.stage === 'done') {
        party = 'again';
        minutes = 0;
        put('quang', { x: 3.1, z: 0.3, face: -1.1 });
    }

    /** They ask in the door, and time stands still meanwhile. */
    function doors() {
        if (chance !== 'screw') return;
        const who = (['vy', 'khoa'] as const).find(
            (each) => !passed.includes(each),
        );
        if (!who || Math.abs(you.x - DOORS[who].x) > 1.25) return;
        const { line, pick } = blocks[who];
        say(line);
        asking.choose(pick, () => {
            passed = [...passed, who];
        });
    }
    function bumps(time: number) {
        stun = Math.max(0, stun - time);
        safe = Math.max(0, safe - time);
        if (chance !== 'screw' || safe || you.air > 0.26) return;
        const hit = SLIDERS.some((_, i) => {
            const { x, z } = sliderAt(i, walk.clock);
            return Math.abs(you.x - x) < 0.5 && Math.abs(you.z - z) < 0.5;
        });
        if (!hit) return;
        stun = 0.8;
        safe = 2;
        effect('bump');
        effect('slam');
    }
    function crawl(time: number) {
        if (chance !== 'pebble') return;
        const to = CRAWL[pebble.point];
        const far = away(pebble, to);
        if (far < 0.05) {
            pebble.point = Math.min(CRAWL.length - 1, pebble.point + 1);
            return;
        }
        pebble.face = Math.atan2(to.x - pebble.x, to.z - pebble.z);
        const by = Math.min(far, time * 0.3) / far;
        pebble.x += (to.x - pebble.x) * by;
        pebble.z += (to.z - pebble.z) * by;
    }
    function others(time: number) {
        const { an, khoa, vy, quang } = people;
        for (const each of [quang, khoa, vy]) stand(each, time);
        if (game.stage === 'race')
            for (const who of ['vy', 'khoa'] as const)
                if (passed.includes(who) && chance === 'screw')
                    walkTo(people[who], DOORS[who].aside, 3.4, time);
        if (isRacing() && chance === 'an' && !reel)
            // He gets to the handle just when the time is over.
            walkTo(
                an,
                { x: HANDLE.x, z: -1 },
                Math.max(
                    0.1,
                    away(an, { x: HANDLE.x, z: -1 }) / Math.max(0.4, left),
                ),
                time,
            );
        else stand(an, time);
        if (!party && !reel) lookAt(quang, you, time);
    }

    return {
        walk,
        you,
        people,
        asking,
        panel,
        close,
        get game() {
            return game;
        },
        get reads() {
            return reads;
        },
        get reel() {
            return (
                reel && {
                    ...reel.shots[reel.at],
                    n: reel.at,
                    back: reel.back > 0,
                }
            );
        },
        get party() {
            return party;
        },
        get carries() {
            return carries;
        },
        get ends() {
            return ends;
        },
        /** What you try to stop now, and the seconds for it. */
        get race() {
            return isRacing() && !reel
                ? { chance, left, of: SECONDS[chance], timed }
                : undefined;
        },
        get stunned() {
            return stun > 0;
        },
        seen(who: Who): Seen | undefined {
            const at = people[who];
            const moment = reel && reel.back <= 0 && reel.shots[reel.at].moment;
            if (who === 'an') {
                if (moment === 'pull')
                    return {
                        at: person({
                            x: HANDLE.x - 0.55,
                            z: -1.3,
                            face: 2.1,
                        }),
                        pose: 'reaches',
                    };
                if (moment === 'lost')
                    return {
                        at: person({ x: 17, z: -0.75, face: 0.4 }),
                        pose: 'shocked',
                        face: 'open',
                    };
                if (party === 'clock' || party === 'sand')
                    return { at, pose: 'cheers', face: 'open' };
                if (party === 'soup' || party === 'eaten')
                    return { at, face: 'smile' };
                if (game.stage === 'trace' && !game.links)
                    return { at, face: 'flat' };
                if (isRacing() && chance === 'an') return { at, face: 'flat' };
                return {
                    at: party ? person({ ...AN, z: -1.36 }) : at,
                    pose: 'sits',
                    face: 'flat',
                };
            }
            if (who === 'vy') {
                const there = person({
                    x: TABLES[1].x + 0.3,
                    z: -0.35,
                    face: -1.1,
                });
                if (moment === 'slip')
                    return { at: there, pose: 'slips', face: 'open' };
                if (moment === 'drop')
                    return { at: there, pose: 'shocked', face: 'open' };
                if (party === 'clock') return { at, pose: 'cheers' };
                if (party === 'soup' || party === 'eaten')
                    return { at, pose: 'carries' };
                if (isRacing() && chance === 'pot')
                    return { at, pose: 'carries', face: 'open' };
                return { at, face: game.stage === 'trace' ? 'flat' : 'smile' };
            }
            if (who === 'khoa') {
                // He would stand before the camera.
                if (moment === 'slip' || moment === 'drop') return;
                if (party === 'clock')
                    return { at, pose: 'cheers', face: 'open' };
                const stands =
                    !!party || game.stage === 'race' || game.links > 2;
                return { at, pose: stands ? 'calm' : 'sits' };
            }
            return {
                at,
                lantern: true,
                face: party === 'clock' || party === 'sand' ? 'flat' : 'smile',
            };
        },
        timed(on: boolean) {
            timed = on;
            asking.timed(on);
        },
        talks(on: boolean) {
            talks = on;
            asking.talks(on);
        },
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            if (game.stage !== 'done')
                game = { ...game, time: game.time + time };
            asking.step(time);
            turn(time);
            if (!reel && wait.step(time)) {
                const now = then;
                then = undefined;
                now?.();
            }
            if (party === 'clock')
                minutes = Math.min(41, minutes + time * 0.42);
            if (party === 'sand') sand = Math.min(1, sand + time * 0.45);
            if (party === 'back') minutes = Math.max(0, minutes - time * 16);

            if (asking.on || reads || reel || party || ends || stun)
                walk.wait(time);
            else walk.step(keys, time);
            if (isRacing() && !reel) {
                bumps(time);
                if (!asking.on) {
                    if (timed) left -= time;
                    if (Math.abs(you.x - TROLLEY.x) < 2.2) walk.teach('Space');
                    crawl(time);
                    doors();
                }
                if (left <= 0) late();
            }
            others(time);
            walk.look();
        },

        // What the street reads
        quest,
        get goal() {
            const { stage, links } = game;
            if (stage === 'trace') return tracing(links);
            if (stage === 'race') return ends ? waiting : chances[chance].goal;
            return stage === 'party' ? waiting : undefined;
        },
        get mark(): Point | undefined {
            if (asking.on || reads || reel || party || ends) return;
            if (game.stage === 'trace') {
                const paper = PAPERS[game.links];
                return { ...paper, y: paper.y + 0.9 };
            }
            const at = spotOf();
            return { ...at, y: at.y + 0.5 };
        },
        get busy() {
            return asking.on || reads || !!reel || !!party;
        },
        get done() {
            return game.stage === 'done';
        },
        get isNew() {
            return game.stage === 'trace' && !game.links;
        },
        get shot(): Run['shot'] {
            if (reel) {
                const { at, far } = LOOKS[reel.shots[reel.at].moment];
                return closeUp(at, far, { pitch: 0.34 });
            }
            if (party === 'clock')
                return closeUp({ x: 25.6, y: 1.15, z: -1.2 }, 7, {
                    pitch: 0.24,
                });
            if (party === 'sand')
                return closeUp({ ...HOURGLASS, y: 1.05 }, 3.6, { pitch: 0.2 });
            if (party === 'soup' || party === 'eaten')
                return closeUp({ x: 24.6, y: 0.8, z: -0.4 }, 7.4, {
                    pitch: 0.36,
                });
            if (party === 'welcome' || party === 'again')
                return closeUp(
                    { x: game.stage === 'done' ? 1 : 2.4, y: 0.9, z: 0 },
                    6,
                    { pitch: 0.3 },
                );
            if (asking.pick)
                return {
                    talk: people[asking.pick.id === 'dinner' ? 'vy' : 'khoa'],
                };
            if (asking.ask) {
                const { x } = PAPERS[game.links];
                return closeUp({ x, y: 0.9, z: -0.9 }, 7, { pitch: 0.42 });
            }
            return { zoom: 0.95 };
        },
        get pose() {
            return {
                shows:
                    carries || (ends && game.won === 'screw')
                        ? { x: you.x, z: you.z + 1 }
                        : undefined,
            };
        },
        get sky() {
            if ((reel && reel.back > 0) || party === 'back') return SKIES.back;
            if (reel?.shots[reel.at].kind === 'frozen') return SKIES.frozen;
            return SKIES.day;
        },
        get tune() {
            if (reads || reel || party) return 'film';
            return game.stage === 'race' ? 'last' : 'ride';
        },
        get train(): TrainLook {
            const base: TrainLook = {
                minutes,
                speed: 1,
                dark: false,
                hands: true,
                suitcase: 'rack',
                window: 'shut',
                sea: false,
                bread: 'whole',
                box: 'shut',
                pot: true,
            };
            const spilled: TrainLook = {
                ...base,
                box: 'tipped',
                soup: 1,
                screw: true,
                pot: false,
                hands: false,
            };
            if (reel) {
                if (reel.back > 0) return { ...base, speed: -3.5, soup: 0.4 };
                const { moment, kind } = reel.shots[reel.at];
                const speed = kind === 'frozen' ? 0 : 1;
                switch (moment) {
                    case 'stop':
                        return {
                            ...spilled,
                            minutes: 40,
                            speed: 0,
                            brake: true,
                        };
                    case 'pull':
                        return {
                            ...spilled,
                            minutes: 39.6,
                            speed,
                            brake: reel.left < 1.2,
                        };
                    case 'lost':
                        return {
                            ...spilled,
                            minutes: 25,
                            speed,
                            pebble: { x: 15.7, z: 0.1, face: WEST },
                        };
                    case 'box':
                        return { ...spilled, minutes: 20.4, speed };
                    case 'drop':
                        return {
                            ...spilled,
                            minutes: 20.2,
                            speed,
                            box: 'shut',
                            soup: 0.3,
                        };
                    case 'slip':
                        return {
                            ...base,
                            minutes: 20,
                            speed,
                            screw: true,
                            pot: false,
                        };
                    default:
                        return { ...base, minutes: 4, speed, open: true };
                }
            }
            if (party) {
                const late = party === 'welcome' || party === 'again';
                return {
                    ...base,
                    speed: party === 'back' ? -3.5 : 1,
                    sand,
                    turned: sand,
                    pebble: late
                        ? undefined
                        : { x: 26, z: -1, y: 0, face: -0.6 },
                    box: late ? 'shut' : 'gone',
                    pot: late,
                };
            }
            if (game.stage === 'race') {
                const at = { ...base, minutes: 20 - left / 60 };
                if (chance === 'screw')
                    return {
                        ...at,
                        minutes: 19 + (1 - left / SECONDS.screw),
                        screw: !ends,
                        pot: true,
                    };
                const now = { ...at, minutes: 20, screw: true, pot: false };
                if (chance === 'pot') return now;
                if (chance === 'box')
                    return {
                        ...now,
                        minutes: 21,
                        soup: 1 - (left / SECONDS.box) * 0.8,
                        box: ends ? 'gone' : 'shut',
                    };
                return {
                    ...spilled,
                    minutes: chance === 'pebble' ? 25 : 39,
                    pebble: carries ? undefined : { ...pebble },
                };
            }
            const { links } = game;
            if (links === 0)
                return { ...spilled, minutes, speed: 0, brake: true };
            if (links < 3) return { ...spilled, minutes };
            if (links === 3)
                return { ...spilled, minutes, box: 'shut', soup: 0.25 };
            return { ...base, minutes, screw: true, open: true };
        },
        /** They block the way with English: what it means comes with the answer. */
        hidesMeaning: (line: Line) =>
            !!asking.pick &&
            (line.en === blocks.vy.line.en || line.en === blocks.khoa.line.en),
        save: () => store.save(game),
        probe: () => ({
            game,
            reads,
            reel: reel && reel.shots[reel.at].moment,
            party,
            chance,
            left,
            ends,
            passed,
            carries,
            pebble: { ...pebble },
            an: { x: people.an.x, z: people.an.z },
            near: walk.near?.kind,
            asking: asking.ask?.id ?? asking.pick?.id,
            reason: asking.reason?.text.en,
            clock: walk.clock,
            ...you,
        }),
    };
}
export type ChainRun = ReturnType<typeof createRun>;
