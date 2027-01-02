/** The one who eats paper in the dark: chews, listens, looks round, talks to itself, goes on. */
import {
    person,
    stand,
    turnTo,
    walkTo,
} from '../../../../street/engine/person';
import { angle, away, wrap, type Spot } from '../../../../street/logic/spot';
import { inSight } from '../../../../street/logic/sight';
import { createPaths, isClear } from '../../kit/paths';
import { BLOCKS, CORNERS, SCREENS } from '../../place/station';
import { haunts } from '../data/map';
import { HAUNTS, mutters, said, type Haunt } from '../data/talk';
import type { Line } from '../../../../data/types';

export const TIMES = {
    eat: [4, 6],
    /** It stops chewing: time to hide. */
    warn: 1,
    look: 2,
    /** It says where it goes, and then goes. */
    tell: 2.6,
    /** As long as the little radio talks. */
    listen: 6,
} as const;
/** How far it sees, and the cosine of half of how wide. */
const EYES = { far: 9, wide: Math.cos(0.72) };
const WALKS = { far: 4.6, wide: Math.cos(0.6) };
const TOUCH = 0.95;
const SPEED = { walk: 2.1, run: 4.2 };
/** So often it turns round before it goes somewhere else. */
const ROUNDS = 2;

export type Doing = 'eat' | 'warn' | 'look' | 'tell' | 'go' | 'run' | 'listen';
const wayTo = createPaths(CORNERS, BLOCKS);

export function createShadow({
    random,
    say,
    arrived,
    noise,
}: {
    random: () => number;
    say: (line: Line) => void;
    /** It is where it said it would go. */
    arrived: (haunt: Haunt) => void;
    noise: (name: string, at: Spot) => void;
}) {
    const who = person({ ...haunts.store, face: haunts.store.eats });
    let haunt: Haunt = 'store';
    let doing: Doing = 'eat';
    let left = 3;
    let rounds = 0;
    let way: Spot[] = [];
    let chew = 0;
    /** Where it turns to while it looks. */
    let middle = 0;
    let radio: Spot | undefined;

    const between = ([low, high]: readonly [number, number]) =>
        low + random() * (high - low);
    function eat() {
        doing = 'eat';
        left = between(TIMES.eat);
    }
    function goTo(spot: Spot, how: 'go' | 'run') {
        doing = how;
        way = wayTo(who, spot) ?? [];
    }
    /** As near to a spot as it can come. */
    function near(spot: Spot): Spot {
        if (wayTo(who, spot)) return spot;
        return CORNERS.filter((corner) => wayTo(who, corner)).reduce(
            (best, next) => (away(next, spot) < away(best, spot) ? next : best),
        );
    }
    return {
        who,
        get haunt() {
            return haunt;
        },
        get doing() {
            return doing;
        },
        get radio() {
            return radio;
        },
        /** The fan of what it sees now, if it sees. */
        get eyes() {
            if (doing === 'look') return EYES;
            if (doing === 'go') return WALKS;
        },
        /** You put the radio down. */
        call(spot: Spot) {
            radio = { ...spot };
            say(said.story);
            goTo(near(spot), 'run');
        },
        /** Nothing has happened: it eats where it was. */
        calm(at: Haunt = haunt) {
            haunt = at;
            Object.assign(who, {
                x: haunts[at].x,
                z: haunts[at].z,
                face: haunts[at].eats,
            });
            radio = undefined;
            rounds = 0;
            eat();
        },
        /** Why it has found you, if it has. */
        finds(you: Spot): 'looked' | 'met' | 'touched' | undefined {
            if (doing === 'run' || doing === 'listen') return;
            const far = away(who, you);
            if (!isClear(who, you, SCREENS)) return;
            if (far < TOUCH) return 'touched';
            if (doing !== 'look' && doing !== 'go') return;
            const { far: reach, wide } = doing === 'look' ? EYES : WALKS;
            if (far > reach || !inSight(who, you, { near: TOUCH, wide }))
                return;
            return doing === 'look' ? 'looked' : 'met';
        },
        step(dt: number) {
            left -= dt;
            if (doing === 'go' || doing === 'run') {
                const to = way[0];
                if (
                    to &&
                    !walkTo(who, to, SPEED[doing === 'go' ? 'walk' : 'run'], dt)
                )
                    return;
                way.shift();
                if (way.length) return;
                if (doing === 'run') {
                    doing = 'listen';
                    left = TIMES.listen;
                    return;
                }
                arrived(haunt);
                rounds = 0;
                eat();
                return;
            }
            stand(who, dt);
            const { eats, looks } = haunts[haunt];
            if (doing === 'listen') {
                if (radio && away(who, radio) > 0.05)
                    turnTo(who, angle(who, radio), 6, dt);
                if (left > 0) return;
                radio = undefined;
                goTo(haunts[haunt], 'go');
            } else if (doing === 'eat' || doing === 'tell') {
                turnTo(who, eats, 5, dt);
                chew -= dt;
                if (doing === 'eat' && chew <= 0) {
                    chew = 0.75;
                    noise('munch', who);
                }
                if (left > 0) return;
                if (doing === 'tell') goTo(haunts[haunt], 'go');
                else if (rounds >= ROUNDS) {
                    const others = HAUNTS.filter((each) => each !== haunt);
                    haunt = others[Math.floor(random() * others.length)];
                    say(mutters[haunt]);
                    doing = 'tell';
                    left = TIMES.tell;
                } else {
                    doing = 'warn';
                    left = TIMES.warn;
                    middle = looks[Math.floor(random() * looks.length)];
                    noise('notice', who);
                }
            } else if (doing === 'warn') {
                // Its back is still to you, but it does not chew any more.
                if (left > 0) return;
                doing = 'look';
                left = TIMES.look;
            } else if (doing === 'look') {
                const part = 1 - left / TIMES.look;
                turnTo(
                    who,
                    middle + Math.sin(part * Math.PI * 2) * 0.55,
                    9,
                    dt,
                );
                if (left > 0) return;
                rounds++;
                eat();
            }
        },
        /** How far its head has turned away from the paper. */
        get turned() {
            return Math.abs(wrap(who.face - haunts[haunt].eats));
        },
    };
}
export type Shadow = ReturnType<typeof createShadow>;
