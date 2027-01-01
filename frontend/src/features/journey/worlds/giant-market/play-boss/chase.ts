/** The page has made itself into a bird. It flies round the yard and loses words: you pick them up in order. */
import { away, type Spot } from '../../../street/logic/spot';
import { FLIGHT, onCrates, rampAt } from './map';
import { fits, requests, WORDS, type Word } from './talk';

const LIES = 16;
/** A word that did not fit flies up, and comes again later. */
const AWAY = 0.9;
const MOST = 4;
/** Metres between two words. */
const APART = 4.6;

export type Fallen = Spot & {
    word: Word;
    since: number;
    /** Seconds since it has slipped out of your paws. */
    slips?: number;
};

const legs = FLIGHT.map((from, i) => {
    const to = FLIGHT[(i + 1) % FLIGHT.length];
    return { from, to, long: away(from, to) };
});
const ROUND = legs.reduce((sum, { long }) => sum + long, 0);
/** So far along the way round. */
export function along(far: number): Spot & { face: number } {
    let left = ((far % ROUND) + ROUND) % ROUND;
    for (const { from, to, long } of legs) {
        if (left <= long) {
            const k = left / long;
            return {
                x: from.x + (to.x - from.x) * k,
                z: from.z + (to.z - from.z) * k,
                face: Math.atan2(to.x - from.x, to.z - from.z),
            };
        }
        left -= long;
    }
    return { ...FLIGHT[0], face: 0 };
}

export function createChase(tell: {
    /** Is there anything to say to it: it fitted, or not. */
    tried: (word: Word, right: boolean, before: readonly Word[]) => void;
}) {
    let far = 0;
    let lost = 0;
    let n = 0;
    let fallen: Fallen[] = [];
    let taken: Word[] = [];
    let face = 0;
    return {
        get words(): readonly Fallen[] {
            return fallen;
        },
        get taken(): readonly Word[] {
            return taken;
        },
        get bird() {
            const { x, z } = along(far);
            return { x, z, y: rampAt(x, z) + 1.9, face };
        },
        /** The whole question, once all of it is there. */
        get asked() {
            return requests.find(
                ([order]) =>
                    order.length === taken.length &&
                    order.every((word, i) => word === taken[i]),
            )?.[1];
        },
        step(dt: number, you: Spot & { y: number; air: number }) {
            const at = along(far);
            const near = away(at, you);
            // It waits for you, but never lets you come too near.
            const speed = near < 3.5 ? 5.6 : near < 7 ? 3.9 : 1.5;
            far += speed * dt;
            lost += speed * dt;
            const want = along(far + 0.6).face;
            face +=
                Math.atan2(Math.sin(want - face), Math.cos(want - face)) *
                Math.min(1, dt * 6);
            fallen = fallen.flatMap((word) => {
                const since = word.since + dt;
                const slips =
                    word.slips === undefined ? undefined : word.slips + dt;
                return since > LIES || (slips ?? 0) > AWAY
                    ? []
                    : [{ ...word, since, slips }];
            });
            for (const word of fallen) {
                if (word.slips !== undefined || word.since < 0.5) continue;
                if (away(word, you) > 0.8) continue;
                const before = taken;
                if (fits(taken, word.word)) {
                    taken = [...taken, word.word];
                    fallen = fallen.filter((each) => each !== word);
                    tell.tried(word.word, true, before);
                } else {
                    fallen = fallen.map((each) =>
                        each === word ? { ...each, slips: 0 } : each,
                    );
                    tell.tried(word.word, false, before);
                }
                break;
            }
            if (lost < APART || fallen.length >= MOST || onCrates(at)) return;
            const free = WORDS.filter(
                (word) =>
                    !taken.includes(word) &&
                    !fallen.some((each) => each.word === word),
            );
            // One that helps is always among them.
            const help = free.filter((word) => fits(taken, word));
            const lies = fallen.some(
                ({ word, slips }) => slips === undefined && fits(taken, word),
            );
            const from = lies || !help.length ? free : help;
            const word = from[n++ % Math.max(1, from.length)];
            if (!word) return;
            lost = 0;
            fallen = [...fallen, { x: at.x, z: at.z, word, since: 0 }];
        },
    };
}
export type Chase = ReturnType<typeof createChase>;
