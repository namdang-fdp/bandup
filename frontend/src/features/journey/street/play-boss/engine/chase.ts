/** He runs with your box. At every corner somebody has seen him, or knows where he cannot be. */
import { createForks } from '../../engine/forks';
import { person, stand, turnTo, walkTo } from '../../engine/person';
import { angle, away, within, type Spot } from '../../logic/spot';
import {
    CALLS,
    CORNER,
    FACING,
    FLIGHT,
    GLIMPSES,
    MUSIC,
    PUPPETS,
    TEASES,
    UP,
    TOP,
    WAYS,
} from '../data/map';
import { forks, said, type Way } from '../data/talk';
import * as rules from '../logic/boss';
import { createWait, type Keys, type Stagehand } from './part';
import type { FoxPose } from './duel';

/** Metres a second: he is always a step ahead. */
const SPEED = 7.4;
/** How near you come before he is gone in a cloud of dust. */
const SHY = { glimpse: 5, tease: 3.6 };
/** Seconds he shows himself at most. */
const SHOWS = 5;
/** Seconds a puppet hangs there. */
const HANGS = 5;
/** Between two bars that he plays by mistake. */
const KEYS = 3.4;

export function createChase(
    hand: Stagehand,
    fox: ReturnType<typeof person>,
    /** He can go no further. */
    cornered: () => void,
) {
    const { walk } = hand;
    const { you } = walk;
    const wait = createWait(() => hand.talks);
    let pose: FoxPose = 'lose';
    /** Runs off the stage, shows himself for a moment, or is somewhere else. */
    let now: 'shock' | 'runs' | 'shows' | 'gone' | 'corner' = 'gone';
    let point = 0;
    let shows = { near: 0, left: 0, tease: false };
    let puppet: { way: Way; time: number } | undefined;
    let keys = 0;

    function puff() {
        hand.emit({ type: 'puff', at: { x: fox.x, z: fox.z } });
        now = 'gone';
    }
    function show(at: Spot & { face: number }, tease: boolean) {
        Object.assign(fox, { ...at, y: 0 });
        pose = 'laugh';
        now = 'shows';
        shows = { near: tease ? SHY.tease : SHY.glimpse, left: SHOWS, tease };
    }
    function corner() {
        Object.assign(fox, { ...CORNER, y: TOP });
        pose = 'pant';
        now = 'corner';
    }

    const turnings = createForks<Way>({
        forks,
        calls: CALLS.map(({ at, area }) => ({
            area,
            from: { x: at.x, z: at.z, y: 1.75 },
        })),
        ways: WAYS,
        at: () => hand.game.fork,
        turn(way) {
            const before = hand.game;
            hand.change(rules.turn(before, way));
            const { fork } = hand.game;
            if (fork > before.fork) {
                puppet = undefined;
                if (fork === forks.length) corner();
                else {
                    show(GLIMPSES[fork], false);
                    turnings.start(2.2);
                }
            } else if (hand.game !== before && PUPPETS[way]) {
                puppet = { way, time: 0 };
                hand.effect('boing', PUPPETS[way]);
                hand.say([said.dead]);
                show(TEASES[fork], true);
                // First you have to find out that it is only wood.
                turnings.start(3);
            }
        },
        // The one who calls is there: the bubble finds the head.
        say: (line) => hand.say([line]),
    });

    function run(dt: number) {
        if (walkTo(fox, FLIGHT[point], SPEED, dt)) point++;
        // Down from the stage
        fox.y = Math.max(0, UP * Math.min(1, (5 - fox.z) / 1.4));
        if (point < FLIGHT.length) return;
        puff();
        turnings.start(0.3);
    }

    return {
        get pose() {
            return pose;
        },
        /** Nobody sees him right now. */
        get hides() {
            return now === 'gone';
        },
        get puppet() {
            return puppet;
        },
        /** He has just lost his last card. */
        begin() {
            now = 'shock';
            pose = 'lose';
            point = 0;
            // Your sentence and his answer take almost nine seconds.
            wait.for(14, 1.2);
        },
        /** The page was loaded again in the middle. */
        resume() {
            const { fork, stage } = hand.game;
            if (stage === 'tell' || fork === forks.length) corner();
            else if (fork) show(GLIMPSES[fork], false);
            turnings.start(1);
        },
        get shocked() {
            return now === 'shock';
        },
        step(input: Keys, dt: number) {
            if (puppet) {
                puppet = { ...puppet, time: puppet.time + dt };
                if (puppet.time > HANGS) puppet = undefined;
            }
            if (now === 'shock') {
                walk.step({ ...input, x: 0, z: 0, jump: false }, dt);
                stand(fox, dt);
                if (!wait.step(dt)) return;
                now = 'runs';
                pose = 'pant';
                hand.effect('whoosh', fox);
                hand.say([said.box]);
                walk.teach('Shift');
                return;
            }
            walk.step(input, dt);
            if (now === 'runs') run(dt);
            if (now === 'shows') {
                stand(fox, dt);
                turnTo(fox, angle(fox, you), 6, dt);
                shows.left -= dt;
                // After a wrong turn he waits for you as long as it takes.
                const late = !shows.tease && shows.left <= 0;
                if (away(you, fox) < shows.near || late) {
                    // Never over somebody who calls where he went.
                    if (shows.tease || !hand.talks)
                        hand.say([shows.tease ? said.tease : said.slow], {
                            x: fox.x,
                            z: fox.z,
                            y: 2.1,
                        });
                    puff();
                }
            }
            if (now === 'corner') {
                stand(fox, dt);
                turnTo(fox, angle(fox, you), 6, dt);
                if (away(you, FACING) < 1.4 && you.y > TOP - 0.4) {
                    hand.change(rules.corner(hand.game));
                    cornered();
                }
                return;
            }
            turnings.step(you, dt);
            if (hand.game.fork !== 2 || !within(MUSIC, you)) return;
            keys -= dt;
            if (keys > 0) return;
            keys = KEYS;
            hand.effect('keys');
        },
    };
}
export type Chase = ReturnType<typeof createChase>;
