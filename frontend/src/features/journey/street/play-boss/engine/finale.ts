/** What happened, why, and what all of this was for. */
import type { Box } from '@/features/town/engine/walk';
import {
    person,
    stand,
    turnTo,
    walkTo,
    type Person,
} from '../../engine/person';
import { SUSPECTS, type Line, type Suspect } from '../../../data/types';
import { VIEW } from '../../engine/view';
import { angle, away } from '../../logic/spot';
import {
    AISLE,
    CAKE,
    CONFESSES,
    CURTAIN,
    GUESTS,
    LISTEN,
    PRESENT,
    STEPS_UP,
    TOP,
    UP,
} from '../data/map';
import { confession, guests, said, type GuestId } from '../data/talk';
import * as rules from '../logic/boss';
import { between } from './view';
import {
    createWait,
    STILL,
    type Keys,
    type Near,
    type Stagehand,
} from './part';

/** Seconds in the dark, until the curtain is open, and until you may walk. */
const DARK = 3;
const OPENS = 1.5;
const SHOWN = 4.2;
/** Seconds E is held for the present. */
const UNPACKS = 1.3;
const PATIENCE = 22;

export function createFinale(hand: Stagehand) {
    const { walk } = hand;
    const { you } = walk;
    const wait = createWait(() => hand.talks);
    /** They come up the stairs after you, one by one. */
    const crowd = Object.fromEntries(
        SUSPECTS.map((who, i) => [
            who,
            { ...person({ ...STEPS_UP, x: STEPS_UP.x + 1 + i }), y: TOP },
        ]),
    ) as Record<Suspect, Person>;
    const guilty = crowd[hand.game.culprit];
    /** `party` is with lights on. */
    let now:
        'answers' | 'why' | 'dark' | 'opens' | 'party' | 'ticket' | 'over' =
        'answers';
    let time = 0;
    let holds = 0;
    /** Everybody jumps and shouts. */
    let cheer = 0;

    /** Everybody to their place; the one who did it comes forward when it is out. */
    function gather(dt: number) {
        for (const who of SUSPECTS) {
            const one = crowd[who];
            const to =
                now === 'why' && one === guilty ? CONFESSES : LISTEN[who];
            if (!walkTo(one, to, 2.8, dt)) continue;
            stand(one, dt);
            turnTo(one, angle(one, one === guilty ? you : guilty), 6, dt);
        }
    }
    function lightsOut() {
        now = 'dark';
        time = 0;
        hand.emit({ type: 'cut' });
        hand.effect('switch');
        hand.emit({ type: 'tune' });
        walk.put(AISLE, AISLE.face);
        hand.say([said.dark]);
    }
    function finish() {
        if (now === 'over') return;
        now = 'over';
        hand.change(rules.end(hand.game));
        hand.emit({ type: 'over' });
    }

    return {
        crowd,
        gather,
        get now() {
            return now;
        },
        get cheer() {
            return cheer;
        },
        /** 1 is shut. */
        get curtain() {
            if (now === 'dark') return 1;
            return now === 'opens' ? Math.max(0, 1 - time / OPENS) : 0;
        },
        /** How far the box is open, from 0 to 1. */
        get unpacked() {
            return hand.game.opened ? 1 : holds / UNPACKS;
        },
        /** The right sentence is said, and then the answer to it. */
        confess(told: Line) {
            now = 'why';
            wait.for(PATIENCE, 1);
            hand.say([told, ...confession(hand.game.culprit), said.told]);
        },
        /** The page was loaded again after the chase. */
        resume() {
            if (hand.game.stage === 'done') now = 'over';
            else if (hand.game.opened) now = 'party';
            else lightsOut();
        },
        *targets(): Generator<Near> {
            if (now !== 'party') return;
            if (!hand.game.opened)
                yield {
                    kind: 'present',
                    ...PRESENT,
                    word: { en: 'Hold to open it', vi: 'Giữ để mở quà' },
                    tells: true,
                    hold: { part: () => holds / UNPACKS },
                };
            else if (hand.game.opened === 1)
                yield {
                    kind: 'tin',
                    ...PRESENT,
                    word: { en: 'Look inside', vi: 'Nhìn vào trong' },
                    tells: true,
                };
            for (const id of Object.keys(GUESTS) as GuestId[])
                yield {
                    kind: 'guest',
                    id,
                    x: GUESTS[id].x,
                    z: GUESTS[id].z + 0.3,
                    y: UP + 1.9,
                    word: 'talk',
                };
        },
        act(near: Near) {
            if (near.kind === 'guest') hand.say([guests[near.id]]);
            if (near.kind !== 'tin') return;
            hand.change(rules.open(hand.game));
            walk.put(you, VIEW.yaw);
            now = 'ticket';
            hand.effect('tin');
            hand.emit({ type: 'tune' });
            hand.say([said.order, said.notMe, said.who]);
            wait.for(PATIENCE, 6);
        },
        /** You walk around your guests, the cake and the box. */
        solids: (): Box[] =>
            now === 'answers' || now === 'why'
                ? []
                : [
                      [
                          CAKE.x - 1.8,
                          CAKE.x + 1.8,
                          CAKE.z - 0.5,
                          CAKE.z + 0.5,
                          1,
                      ],
                      ...[...Object.values(GUESTS), PRESENT].map(
                          ({ x, z }): Box => [
                              x - 0.24,
                              x + 0.24,
                              z - 0.22,
                              z + 0.22,
                              1,
                          ],
                      ),
                  ],
        /** Past the party, to the last card. */
        skip: finish,
        step(keys: Keys, dt: number) {
            time += dt;
            cheer = Math.max(0, cheer - dt);
            if (now === 'why') {
                walk.wait(dt);
                gather(dt);
                if (wait.step(dt)) lightsOut();
                return;
            }
            if (now === 'dark') {
                walk.wait(dt);
                if (time < DARK) return;
                now = 'opens';
                time = 0;
                cheer = 5;
                hand.effect('surprise');
                hand.emit({ type: 'tune' });
                hand.say([said.surprise, said.bow, said.forMe]);
                return;
            }
            if (now === 'opens') {
                walk.wait(dt);
                if (time > SHOWN) now = 'party';
                return;
            }
            if (now !== 'party') {
                walk.step(STILL, dt);
                if (now === 'ticket' && wait.step(dt)) finish();
                return;
            }
            const opens =
                !!keys.hold &&
                walk.near?.kind === 'present' &&
                away(you, PRESENT) < 1.5;
            // Busy paws
            walk.step(opens ? { ...keys, x: 0, z: 0, jump: false } : keys, dt);
            if (opens && !hand.game.opened) {
                if (Math.floor(holds * 4) !== Math.floor((holds + dt) * 4))
                    hand.effect('rip');
                holds += dt;
                if (holds >= UNPACKS) {
                    hand.change(rules.open(hand.game));
                    // So that everybody sees it
                    walk.put(you, VIEW.yaw);
                    cheer = 4;
                    hand.emit({ type: 'hat' });
                    hand.effect('tada');
                    hand.say([said.hat]);
                }
            } else holds = Math.max(0, holds - dt);
        },
        get shot() {
            if (now === 'dark' || now === 'opens') return { still: CURTAIN };
            if (now === 'why') return between(you, guilty, TOP);
            return { zoom: now === 'ticket' ? 0.72 : 0.98 };
        },
    };
}
export type Finale = ReturnType<typeof createFinale>;
