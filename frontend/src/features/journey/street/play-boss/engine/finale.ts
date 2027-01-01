/** What happened, why, and what all of this was for. */
import { person, stand, turnTo, walkTo } from '../../engine/person';
import { angle, away } from '../../logic/spot';
import {
    AISLE,
    CONFESSES,
    CURTAIN,
    GUESTS,
    PRESENT,
    STEPS_UP,
    TOP,
    UP,
} from '../data/map';
import { confession, guests, said, type GuestId } from '../data/talk';
import * as rules from '../logic/boss';
import {
    createWait,
    STILL,
    type Keys,
    type Near,
    type Stagehand,
} from './part';

/** Seconds in the dark, until the curtain is open, and until you may walk. */
const DARK = 2.3;
const OPENS = 1.5;
const VIEW = 4.2;
/** Seconds E is held for the present. */
const UNPACKS = 1.3;
const PATIENCE = 22;

export function createFinale(hand: Stagehand) {
    const { walk } = hand;
    const { you } = walk;
    const wait = createWait(() => hand.talks);
    const guilty = person(STEPS_UP);
    guilty.y = TOP;
    /** `party` is with lights on. */
    let now:
        'answers' | 'why' | 'dark' | 'opens' | 'party' | 'ticket' | 'over' =
        'answers';
    let time = 0;
    let holds = 0;
    /** Everybody jumps and shouts. */
    let cheer = 0;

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
        guilty,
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
        /** The right sentence is said. */
        confess() {
            now = 'why';
            Object.assign(guilty, STEPS_UP);
            wait.for(PATIENCE, 1);
            hand.say([...confession(hand.game.culprit), said.told]);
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
            now = 'ticket';
            hand.effect('tin');
            hand.emit({ type: 'tune' });
            hand.say([said.order, said.notMe, said.who]);
            wait.for(PATIENCE, 6);
        },
        /** Past the party, to the last card. */
        skip: finish,
        step(keys: Keys, dt: number) {
            time += dt;
            cheer = Math.max(0, cheer - dt);
            if (now === 'why') {
                walk.wait(dt);
                if (walkTo(guilty, CONFESSES, 2.6, dt)) {
                    stand(guilty, dt);
                    turnTo(guilty, angle(guilty, you), 7, dt);
                }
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
                if (time > VIEW) now = 'party';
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
                    cheer = 4;
                    hand.emit({ type: 'hat' });
                    hand.effect('tada');
                    hand.say([said.hat]);
                }
            } else holds = Math.max(0, holds - dt);
        },
        get shot() {
            if (now === 'dark' || now === 'opens') return { still: CURTAIN };
            if (now === 'why') return { talk: guilty };
            return { zoom: now === 'ticket' ? 0.85 : 1.12 };
        },
    };
}
export type Finale = ReturnType<typeof createFinale>;
