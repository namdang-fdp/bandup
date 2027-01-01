/** Three cards on the stage: what he reads, what you show him, and what falls from above. */
import { SUSPECTS, type Suspect } from '../../../data/types';
import { ease } from '@/features/town/engine/player';
import { person, turnTo } from '../../engine/person';
import { angle, away, type Spot } from '../../logic/spot';
import {
    BEAM,
    BOARDS,
    CURTAIN,
    ENCORE,
    ENTER,
    PEOPLE,
    RAIL,
    ropeOf,
    SIGNS,
    STANDS,
    UP,
    VIEW,
} from '../data/map';
import {
    claims,
    gasp,
    notMe,
    PROOFS,
    reads,
    said,
    type ProofId,
} from '../data/talk';
import * as rules from '../logic/boss';
import { between } from './view';
import * as falls from '../logic/falls';
import { begin, partAt, readOn, type Reading } from '../logic/reading';
import {
    createWait,
    STILL,
    type Keys,
    type Near,
    type Part,
    type Stagehand,
} from './part';

/** Seconds between two things that fall: none while you listen, more while he is angry. */
const OFTEN = { 1: undefined, 2: 2.8, 3: 0.62 };
/** How long he throws everything he has before the last card. */
const STORM = 7.5;
/** Seconds the curtain takes, and how long it stays down. */
const CURTAINS = { moves: 1.1, down: 4.2 };
/** How near the lamp has to be to somebody, and how you push it. */
const SHINES = 0.8;
const PUSH = { near: 0.78, deep: 0.7, speed: 2.5 };
/** In front of somebody it clicks, and you have to push this many seconds to get it on again. */
const CLICK = 0.35;
/** From so far away you can throw something into the light: also over the lamp. */
const THROW = 4.3;
/** Seconds until a sign that is pulled hits him. */
const SWING = 0.75;
/** The longest he may talk. */
const PATIENCE = 14;
const PAGE = { 1: 1, 2: 2, 3: 2 } as const;

export type FoxPose = 'smirk' | 'laugh' | 'lose' | 'bow' | 'pant';
/** `rules`: what the next card wants. `won`: a card burns, and the next one comes. */
type Phase =
    'welcome' | 'rules' | 'play' | 'won' | 'lost' | 'storm' | 'claim' | 'ask';

export function createDuel(
    hand: Stagehand,
    /** The last card: now somebody has to answer. */
    ask: () => void,
) {
    const { walk } = hand;
    const { you } = walk;
    const wait = createWait(() => hand.talks);
    const fox = { ...person({ ...BEAM, face: 0 }), y: BEAM.y };
    let pose: FoxPose = 'smirk';
    let phase: Phase = 'welcome';
    let sky = falls.clear();
    let storm = 0;
    /** What he reads, if he reads. `again` when he has to do it more slowly. */
    let reading: Reading | undefined;
    let again = false;
    /** The sign on its way to him, and how long it has been. */
    let hit: { part: number; time: number } | undefined;
    let lamp = RAIL.start;
    let pushed = false;
    /** Seconds until it leaves the place where it has clicked. */
    let stays = 0;
    /** You have both paws on the lamp right now. */
    let pushes = false;
    let holding: ProofId | undefined;
    /** Somebody shows you a paper that fits. */
    let shows: { who: Suspect; left: number } | undefined;
    const curtain = { at: 0, to: 0 };

    const round = () => hand.game.round;
    const lit = () =>
        round() === 2 && phase === 'play'
            ? SUSPECTS.find((who) => Math.abs(PEOPLE[who].x - lamp) < SHINES)
            : undefined;

    function start() {
        phase = 'rules';
        pose = 'smirk';
        sky = falls.clear(2);
        hit = undefined;
        reading = undefined;
        again = false;
        holding = undefined;
        lamp = RAIL.start;
        shows = undefined;
        Object.assign(fox, { x: BEAM.x, z: BEAM.z, y: BEAM.y, face: 0 });
        hand.emit({ type: 'tune' });
        if (round() === 1) hand.say([said.first]);
        if (round() === 2) hand.say([said.second]);
    }
    /** You have read what this card wants. */
    function go() {
        if (phase !== 'rules') return;
        phase = 'play';
        if (round() === 3) {
            phase = 'storm';
            storm = STORM;
            sky = falls.clear(0.4);
        }
    }
    function wins() {
        phase = 'won';
        pose = 'lose';
        sky = falls.noMore(sky);
        hand.emit({ type: 'card' });
        wait.for(PATIENCE, 1);
    }
    /** That cost a shield. Without any left the curtain falls. */
    function hurt() {
        pose = 'laugh';
        sky = falls.noMore(sky);
        if (!rules.isLost(hand.game)) return false;
        phase = 'lost';
        reading = undefined;
        curtain.to = 1;
        wait.for(PATIENCE, CURTAINS.down);
        return true;
    }

    function pull(part: number) {
        const { game, result } = rules.pull(hand.game, part);
        if (!result) return;
        hand.emit({ type: 'hush' });
        reading = undefined;
        hand.change(game);
        hand.effect('rope');
        if (result === 'right') {
            hit = { part, time: 0 };
            return;
        }
        hand.effect('buzz');
        again = true;
        const lost = hurt();
        hand.say(lost ? [said.true, said.lost] : [said.true]);
    }
    function throwIn() {
        const who = lit();
        if (!who || !holding) return;
        const { game, result } = rules.show(hand.game, who, holding);
        if (!result) return;
        hand.change(game);
        hand.effect('whoosh');
        holding = undefined;
        if (result === 'one') {
            hand.effect('stamp');
            hand.say([gasp[who], said.half]);
            return;
        }
        if (result === 'both') {
            hand.effect('stamp');
            wins();
            hand.say([said.third]);
            return;
        }
        hand.effect('buzz');
        if (result === 'person') shows = { who, left: 7 };
        const line =
            result === 'person'
                ? notMe[who]
                : result === 'note'
                  ? said.nobody
                  : said.wet;
        const lost = hurt();
        hand.say(lost ? [line, said.lost] : [line]);
    }

    function pushLamp(keys: Keys, dt: number) {
        const side = Math.sign(keys.x);
        const before = (lamp - you.x) * side;
        pushes =
            side !== 0 &&
            // Past it in any other way, and it stays where it is.
            keys.z === 0 &&
            Math.abs(you.z - RAIL.z) < PUSH.deep &&
            before > 0 &&
            before < PUSH.near;
        if (!pushes) {
            stays = Object.values(PEOPLE).some(({ x }) => x === lamp)
                ? CLICK
                : 0;
            return;
        }
        // Both paws on it, right behind it: or you would slip off at its corner.
        you.z += (RAIL.z - you.z) * ease(14, dt);
        stays -= dt;
        if (stays > 0) return;
        const from = lamp;
        const to = from + side * PUSH.speed * dt;
        lamp = Math.max(RAIL.from, Math.min(RAIL.to, to));
        const passed = Object.values(PEOPLE).find(
            ({ x }) => (x - from) * side > 0 && (x - lamp) * side <= 0,
        );
        if (passed) {
            lamp = passed.x;
            stays = CLICK;
            hand.effect('lamp');
        }
        if (!pushed) hand.effect('scrape');
        pushed = true;
    }
    function rain(dt: number) {
        const often =
            phase === 'play' && !hit && !pushes
                ? OFTEN[round()]
                : phase === 'storm'
                  ? OFTEN[3]
                  : undefined;
        const next = falls.fall(sky, often, you, BOARDS, dt, hand.random);
        sky = next.falls;
        for (const each of next.landed)
            hand.effect(each.kind === 'cloud' ? 'puff' : 'thud', each);
        if (!next.hit) return;
        // Only your head: nothing of this costs a shield, or what you hold.
        hand.emit({ type: 'dizzy' });
        hand.effect('dizzy');
    }
    function read(dt: number) {
        if (round() !== 1 || phase !== 'play' || hit) return;
        if (!reading) {
            if (hand.talks) return;
            reading = begin(again);
            pose = 'smirk';
            hand.emit({ type: 'read', slow: again });
            return;
        }
        const { parts } = reads(hand.game.culprit);
        const next = readOn(parts, reading, dt);
        if (next.begins) hand.emit({ type: 'read', slow: true });
        reading = next.reading;
    }
    function swing(dt: number) {
        if (!hit) return;
        const before = hit.time;
        hit = { ...hit, time: before + dt };
        if (before < SWING && hit.time >= SWING) {
            hand.effect('burst', fox);
            wins();
            hand.say([said.ears]);
        }
    }

    const part: Part = {
        *targets(): Generator<Near> {
            if (phase !== 'play') return;
            if (round() === 1 && !hit) {
                for (const i of SIGNS.keys())
                    if (
                        !hand.game.pulled.includes(i) &&
                        (again || (reading && isDown(i)))
                    )
                        yield {
                            kind: 'rope',
                            id: `rope-${i}`,
                            part: i,
                            ...ropeOf(i),
                            word: { en: 'Pull it down', vi: 'Giật dây' },
                            tells: true,
                        };
            }
            if (round() !== 2) return;
            const who = lit();
            if (who && holding && away(you, PEOPLE[who]) < THROW)
                yield {
                    kind: 'throw',
                    // A step ahead of you, on the way there
                    x: you.x + (PEOPLE[who].x - you.x) * 0.25,
                    z: you.z + (PEOPLE[who].z - you.z) * 0.25,
                    y: UP + 0.9,
                    word: { en: 'Throw it in', vi: 'Ném vào ánh sáng' },
                    tells: true,
                };
            for (const id of PROOFS)
                if (holding !== id && !hand.game.shown.includes(id))
                    yield {
                        kind: 'proof',
                        id,
                        ...STANDS[id],
                        word: 'take',
                        tells: true,
                    };
        },
        act(near: Near) {
            if (near.kind === 'rope') pull(near.part);
            else if (near.kind === 'throw') throwIn();
            else if (near.kind === 'proof') {
                holding = near.id;
                hand.effect('page');
            }
        },
        solids: () => [
            // Nobody leaves before the last card.
            [23.9, 24.1, -1.6, 1.6, 2],
            [30.9, 33.1, 3.6, 3.78, 0.9],
            ...Object.values(PEOPLE).map(
                ({ x, z }) =>
                    [x - 0.22, x + 0.22, z - 0.2, z + 0.2, 1] as const,
            ),
            ...(round() === 2
                ? [
                      [
                          lamp - 0.28,
                          lamp + 0.28,
                          RAIL.z - 0.24,
                          RAIL.z + 0.24,
                          1,
                      ] as const,
                  ]
                : []),
        ],
        step(keys: Keys, dt: number) {
            const dizzy = sky.dizzy > 0;
            const free =
                phase !== 'rules' &&
                phase !== 'lost' &&
                phase !== 'claim' &&
                phase !== 'ask';
            pushes = false;
            if (free && round() === 2 && !dizzy) pushLamp(keys, dt);
            walk.step(dizzy || !free ? STILL : keys, dt);
            rain(dt);
            read(dt);
            swing(dt);
            shows =
                shows && shows.left > dt
                    ? { ...shows, left: shows.left - dt }
                    : undefined;
            const way = Math.sign(curtain.to - curtain.at);
            const before = curtain.at;
            curtain.at = Math.max(
                0,
                Math.min(1, curtain.at + (way * dt) / CURTAINS.moves),
            );
            if (phase === 'lost' && before < 1 && curtain.at === 1) {
                Object.assign(fox, { ...ENCORE, y: 0 });
                hand.emit({ type: 'puff', at: ENCORE });
            }
            if (phase === 'play' && pose === 'laugh' && !hand.talks)
                pose = 'smirk';
            if (phase !== 'claim' && phase !== 'ask' && phase !== 'lost')
                turnTo(fox, angle(fox, you) * 0.5, 4, dt);
            if (phase === 'storm') {
                storm -= dt;
                if (storm <= 0 && sky.dizzy === 0) comesDown();
            }
            if (!wait.step(dt)) return;
            if (phase === 'lost') {
                const page = PAGE[round()];
                hand.change(rules.again(hand.game));
                curtain.to = 0;
                walk.put(ENTER, ENTER.face);
                hand.emit({ type: 'lost', page });
                start();
            } else if (phase === 'claim') {
                phase = 'ask';
                ask();
            } else start();
        },
        get shot() {
            if (curtain.to === 1 || curtain.at > 0.5) return { still: CURTAIN };
            if (phase === 'claim' || phase === 'ask')
                return between(you, fox, UP);
            const dx = (you.x - 32) * 0.3;
            return {
                still: {
                    from: { ...VIEW.from, x: VIEW.from.x + dx },
                    at: { ...VIEW.at, x: VIEW.at.x + dx },
                },
            };
        },
    };
    /** He jumps down to you, with the note in his paw. */
    function comesDown() {
        phase = 'claim';
        pose = 'smirk';
        sky = falls.clear();
        // In front of the three, so that nobody stands between you and him.
        const x = Math.max(27.5, Math.min(36.5, you.x));
        const spot: Spot = { x, z: Math.max(0.9, Math.min(2, you.z)) };
        const at: Spot = { x: x + (x < 32 ? 1.7 : -1.7), z: spot.z - 0.4 };
        walk.put(spot, angle(spot, at));
        Object.assign(fox, { ...at, y: UP, face: angle(at, you) });
        hand.emit({ type: 'puff', at });
        hand.say([claims(hand.game.culprit)]);
        wait.for(PATIENCE, 1);
    }
    /** How many signs hang there: one more for every part he has begun. */
    function isDown(i: number) {
        if (round() !== 1) return false;
        if (again) return true;
        return (
            !!reading && partAt(reads(hand.game.culprit).parts, reading) >= i
        );
    }

    return {
        ...part,
        get shot() {
            return part.shot;
        },
        fox,
        get pose() {
            return pose;
        },
        get phase() {
            return phase;
        },
        get falls() {
            return sky;
        },
        get lamp() {
            return lamp;
        },
        get pushed() {
            return pushed;
        },
        get lit() {
            return lit();
        },
        get holding() {
            return holding;
        },
        /** What lies in front of you, or what you hold: you can read it. */
        get reads(): ProofId | undefined {
            if (round() !== 2 || phase !== 'play') return;
            const near = PROOFS.find(
                (id) =>
                    !hand.game.shown.includes(id) &&
                    away(you, STANDS[id]) < 1.35,
            );
            return near ?? holding;
        },
        get shows() {
            return shows?.who;
        },
        get curtain() {
            return curtain.at;
        },
        get hit() {
            return hit;
        },
        /** The part he reads right now. */
        get part() {
            return reading && phase === 'play' && round() === 1
                ? partAt(reads(hand.game.culprit).parts, reading)
                : undefined;
        },
        isDown,
        go,
        /** You have just come in, or the page was loaded again. */
        begin(fresh: boolean) {
            wait.for(PATIENCE, 0.5);
            if (fresh && round() === 1) hand.say([said.welcome]);
        },
        /** A wrong answer to the last card. Returns whether the round is lost. */
        missed() {
            const lost = hurt();
            if (!lost) phase = 'ask';
            return lost;
        },
    };
}
export type Duel = ReturnType<typeof createDuel>;
