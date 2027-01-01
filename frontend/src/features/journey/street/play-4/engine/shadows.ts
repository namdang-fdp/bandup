/** What the shadows of 8:10 do: their own story, what you make of it, and what really happened. */
import type { Line, Suspect } from '../../../data/types';
import { ease } from '@/features/town/engine/player';
import { person } from '../../engine/person';
import type { Spot } from '../../logic/spot';
import { about, type QuestionId } from '../data/case';
import { PARCEL } from '../data/map';
import { inStory, parcelThere, type Shadow } from '../logic/tape';

/** Seconds a wrong sentence comes true, and the one who tore away walks before the picture ends. */
const WRONG = 3.6;
const TORN = 3.2;
/** Where the truth of each begins, away from their story. Ms. Hoa was at the noodle stall. */
const FROM: Record<Suspect, Spot> = {
    nam: { x: 16.4, z: 0.3 },
    hoa: { x: 30.4, z: -0.9 },
    tu: { x: 60, z: -0.6 },
};
/** In front of the parcel. */
const WAITS: Spot = { x: 2.9, z: -1.1 };

/** `story` is what was said, `solid` is proved, `torn` cannot be true, `true` is what happened. */
export type Look = 'story' | 'solid' | 'torn' | 'true';
export type Seen = {
    at: Shadow;
    look: Look;
    /** From 0 to 1. */ there: number;
};

const walker = (spot: Spot, face: number, stride = 0, run = false): Shadow => ({
    ...person({ ...spot, face }),
    stride,
    pace: stride ? 1 : 0,
    run,
    rides: false,
});

export function createScene(culprit: Suspect) {
    let clock = 0;
    /** What you work out right now, or have just worked out. */
    let stage: QuestionId | undefined;
    let solved = false;
    let solvedAt = 0;
    let wrong: { id: QuestionId; at: number; line: Line } | undefined;
    let torn: number | undefined;
    const proved = new Set<Suspect>();
    const isWrong = (id: QuestionId) =>
        wrong?.id === id && clock - wrong.at < WRONG
            ? clock - wrong.at
            : undefined;

    /** The one who is not in the story. */
    function truth(): Seen | undefined {
        const west = -Math.PI / 2;
        if (stage === 'two') {
            const since = solved ? clock - solvedAt : -1;
            if (since < 0) {
                const shrugs = isWrong('two');
                return {
                    at: {
                        ...walker(WAITS, west),
                        air: shrugs ? Math.abs(Math.sin(shrugs * 7)) * 0.16 : 0,
                    },
                    look: 'true',
                    there: 1,
                };
            }
            // To the parcel, and away with it
            const there = Math.min(1, since / 1.1);
            const gone = Math.max(0, since - 1.5) * 2;
            const x = WAITS.x + (PARCEL.x + 0.75 - WAITS.x) * there + gone;
            return {
                at: walker(
                    { x, z: WAITS.z - there * 0.35 + Math.min(0.5, gone) },
                    gone ? -west : west,
                    there < 1 || gone ? since * 12 : 0,
                ),
                look: 'true',
                there: Math.max(0, 1 - gone / 9),
            };
        }
        const start = stage === 'one' ? (solved ? solvedAt : undefined) : torn;
        if (start === undefined) return;
        const since = clock - start;
        if (since > TORN) return;
        const { x, z } = FROM[culprit];
        return {
            at: walker({ x: x - since * 2.2, z }, west, since * 13.6),
            look: 'true',
            there: 1 - since / TORN,
        };
    }

    return {
        story: inStory,
        /** One more moment. */
        step(dt: number) {
            clock += dt;
        },
        /** The paper does not fit: two of them, from now on. */
        tear() {
            torn = clock;
        },
        stage(id: QuestionId) {
            stage = id;
            solved = false;
            wrong = undefined;
        },
        right(id: QuestionId) {
            wrong = undefined;
            solved = true;
            solvedAt = clock;
            if (id === 'three') proved.add(about(culprit, id));
        },
        wrong(id: QuestionId, line: Line) {
            wrong = { id, at: clock, line };
        },
        /** The sentence that has just come true, and should not have. */
        get odd() {
            return wrong && clock - wrong.at < WRONG ? wrong.id : undefined;
        },
        get stageNow() {
            return stage;
        },
        get solved() {
            return solved;
        },
        /** Somebody in their own story, as you see them now. */
        seen(
            who: Suspect,
            time: number,
            placed: readonly Suspect[],
        ): Seen | undefined {
            const at = inStory(who, time);
            if (!at) return;
            if (who !== culprit) {
                const zips =
                    about(culprit, 'three') === who && isWrong('three');
                if (!zips)
                    return {
                        at,
                        look: placed.includes(who) ? 'solid' : 'story',
                        there: 1,
                    };
                // Here and at the door and here again, out of breath
                const way = Math.sin(zips * 7);
                return {
                    at: {
                        ...walker(
                            { x: at.x - Math.abs(way) * 5, z: at.z + 0.9 },
                            (Math.cos(zips * 7) * way > 0 ? -1 : 1) *
                                (Math.PI / 2),
                            zips * 40,
                            true,
                        ),
                    },
                    look: 'solid',
                    there: 1,
                };
            }
            if (!placed.includes(who)) return { at, look: 'story', there: 1 };
            // Nobody believes it any more.
            if (stage === 'two' || stage === 'three') return;
            const gone = stage === 'one' && solved ? clock - solvedAt : 0;
            if (gone > 1) return;
            const proud = stage === 'one' ? isWrong('one') : undefined;
            return {
                at: proud
                    ? { ...at, air: Math.abs(Math.sin(proud * 6)) * 0.22 }
                    : at,
                look: proud ? 'story' : 'torn',
                there: 1 - gone,
            };
        },
        truth,
        /** Whom you look at while you think. */
        focus(time: number): Spot | undefined {
            if (!stage) return;
            if (stage === 'two') return WAITS;
            return inStory(about(culprit, stage), time);
        },
        /** The parcel, where it lies or is carried. */
        parcel(time: number): (Spot & { y: number }) | undefined {
            if (stage !== 'two')
                return parcelThere(time) ? { ...PARCEL, y: 0.1 } : undefined;
            const hops = isWrong('two');
            if (hops) {
                // It walks away alone, and thinks better of it.
                const far = Math.sin((hops / WRONG) * Math.PI) * 2.2;
                return {
                    x: PARCEL.x - far,
                    z: PARCEL.z + 0.5 * Math.min(1, far),
                    y: 0.1 + Math.abs(Math.sin(hops * 9)) * 0.3,
                };
            }
            const since = solved ? clock - solvedAt : 0;
            if (since < 1.1) return { ...PARCEL, y: 0.1 };
            const { at, there } = truth()!;
            if (there <= 0.05) return;
            const up = ease(6, since - 1.1);
            return {
                x: PARCEL.x + (at.x - PARCEL.x) * up,
                z: PARCEL.z + (at.z + 0.1 - PARCEL.z) * up,
                y: 0.1 + up * 0.75,
            };
        },
    };
}
