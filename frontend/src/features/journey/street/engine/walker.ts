/** Bu on the street, frame by frame: what is the same in every chapter. Knows nothing of drawing or sound. */
import {
    createPlayer,
    stepPlayer,
    type Input,
} from '@/features/town/engine/player';
import type { Box, Place } from '@/features/town/engine/walk';
import type {
    StreetEvent,
    StreetMap,
    Target,
    Teaching,
    ToyTarget,
} from '../chapter';
import { angle, away, within, wrap, type Spot } from '../logic/spot';

/** Bu is quicker than people in the alley: the camera is further away. */
const QUICK = 1.35;
const REACH = 1.35;
/** How far and how wide the torch shines, and as a cosine. */
export const TORCH = { far: 5.5, wide: Math.cos(0.5) };

type Rules<T extends Target> = {
    /** Where Bu stands at first. */
    at: Spot;
    /** What is shut right now, besides the map and its crates. */
    solids?: () => Box[];
    /** What E would do something with. The toys are there anyway. */
    targets?: () => Iterable<T>;
    /** E at one of them. */
    act?: (near: T) => void;
};

export function createWalker<T extends Target>(
    map: Pick<StreetMap, 'place' | 'toys' | 'puddles' | 'sheets' | 'crates'>,
    emit: (event: StreetEvent) => void,
    { at, solids, targets, act }: Rules<T>,
) {
    const you = createPlayer({
        ...map.place,
        spawn: { ...at, face: 0, yaw: 0 },
    });
    /** Seconds since something happened, for the things that wait. */
    let clock = 0;
    let near: T | ToyTarget | undefined;
    let torch = false;
    const taught = new Set<Teaching>();
    let wasIn = { puddle: false, sheet: false };
    /** Seconds a wet sheet still hangs over your ears. */
    let covered = 0;

    let place: Place = map.place;
    let shape = '';
    function placeNow() {
        const list = solids?.() ?? [];
        // Crates, unless you are above them
        if (you.air < 0.26) list.push(...map.crates);
        const key = list.map((box) => box.join()).join('|');
        if (key !== shape) {
            shape = key;
            place = { ...map.place, boxes: [...map.place.boxes, ...list] };
        }
        return place;
    }

    function* all(): Generator<T | ToyTarget> {
        if (targets) yield* targets();
        for (const { id, kind, x, z, y } of map.toys)
            yield {
                kind: 'toy',
                id,
                toy: kind,
                x,
                z,
                y,
                word: kind === 'person' ? 'talk' : 'touch',
                over: 0.55,
            };
    }
    const isToy = (target: T | ToyTarget): target is ToyTarget =>
        target.kind === 'toy';

    function look() {
        let best: T | ToyTarget | undefined;
        let least = REACH;
        for (const target of all()) {
            const far = away(you, target);
            // What the chapter needs comes before what is only for fun.
            const cost = far + (isToy(target) ? 0.25 : 0);
            if (cost < least) [best, least] = [target, cost];
        }
        if (best?.kind === near?.kind && best?.id === near?.id) return;
        near = best;
        emit({ type: 'near', near });
    }

    function press() {
        if (!near) return;
        if (isToy(near)) {
            const { id, toy, x, z, y } = near;
            emit({ type: 'toy', id, toy, at: { x, z } });
            const person = map.toys.find((each) => each.id === id);
            if (person?.kind === 'person')
                emit({
                    type: 'say',
                    lines: [person.says],
                    from: { x, z, y: y + 0.4 },
                });
        } else act?.(near);
        look();
    }

    return {
        you,
        get near() {
            return near;
        },
        get clock() {
            return clock;
        },
        get torch() {
            return torch;
        },
        get covered() {
            return covered;
        },
        toggleTorch() {
            torch = !torch;
        },
        /** How much of a spot the torch shows, from 0 to 1. */
        lit(spot: Spot) {
            if (!torch) return 0;
            const far = away(you, spot);
            if (far > TORCH.far) return 0;
            const cos = Math.cos(wrap(angle(you, spot) - you.face));
            return far < 0.7 || cos > TORCH.wide ? 1 : 0;
        },
        teach(key: Teaching) {
            if (taught.has(key)) return;
            taught.add(key);
            emit({ type: 'teach', key });
        },
        /** Bu stands somewhere else now. */
        put(spot: Spot, face = you.face) {
            Object.assign(you, { x: spot.x, z: spot.z, speed: 0, face });
            you.y = map.place.groundAt(spot.x, spot.z);
        },
        /** Finds what is near again, after something has changed. */
        look,
        /** Only the time goes on. */
        wait(dt: number) {
            clock += Math.min(dt, 0.05);
        },
        /** One moment of walking, and E. Call `look` when all else has moved too. */
        step(input: Input, dt: number, pace = 1) {
            const time = Math.min(dt, 0.05);
            clock += time;
            const wet = map.puddles.some(
                ([x, z, r]) => you.air === 0 && away(you, { x, z }) < r,
            );
            const sheet = map.sheets.some((area) => within(area, you));
            if (wet && !wasIn.puddle)
                emit({ type: 'splash', at: { x: you.x, z: you.z } });
            if (sheet && !wasIn.sheet) {
                covered = 0.9;
                emit({ type: 'effect', name: 'rustle', at: you });
            }
            wasIn = { puddle: wet, sheet };
            covered = Math.max(0, covered - time);
            const quick = QUICK * (wet ? 0.55 : 1) * (covered > 0 ? 0.4 : 1);
            const { stepped, landed } = stepPlayer(
                you,
                { ...input, use: false },
                0,
                dt,
                placeNow(),
                quick * pace,
            );
            if (stepped || landed)
                emit({ type: 'step', wet, run: input.run || landed });
            if (input.use) press();
        },
    };
}

/** As the street sees it, whatever its targets are. */
export type Walker = Omit<ReturnType<typeof createWalker>, 'near'> & {
    readonly near?: Target;
};
