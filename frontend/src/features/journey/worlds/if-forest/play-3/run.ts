/** Chapter 3, frame by frame: four clues, three regrets, one change, and a minute in last night. */
import type { Line } from '../../../data/types';
import type { Run, Target } from '../../../street/chapter';
import { lookAt, person, walkTo } from '../../../street/engine/person';
import { createWalker } from '../../../street/engine/walker';
import { away, type Spot } from '../../../street/logic/spot';
import { createHand, STILL, type Event, type Keys } from '../kit/hand';
import { bu } from '../kit/lines';
import { SKIES } from '../place/skies';
import {
    ASHES,
    BRIDGE,
    CAMERA,
    FALLEN_SIGN,
    PIP_HOME,
    TENT,
} from '../place/spots';
import { MINUTE, POURS, store, type Game } from './game';
import { map, START } from './map';
import { createNight, PLACES, type Night, type NightPlace } from './night';
import {
    clues,
    CLUES,
    goals,
    hints,
    links,
    quest,
    said,
    sorry,
    SORRY,
    TIMES,
    type ClueId,
    type LinkId,
    type SorryId,
} from './talk';

type Near = Target &
    (
        | { kind: 'clue'; id: ClueId }
        | { kind: 'sorry'; id: SorryId }
        | { kind: 'ashes' }
        | { kind: 'night'; id: NightPlace }
    );
type Stand = Spot & { face: number };

export const CLUE_SPOTS: Record<ClueId, Spot & { y: number }> = {
    sign: { x: FALLEN_SIGN.x, z: FALLEN_SIGN.z + 0.5, y: 0.6 },
    camera: { x: CAMERA.x, z: CAMERA.z + 0.7, y: 1.3 },
    flag: { x: TENT.x + 0.4, z: TENT.z + 1.9, y: 1.7 },
    hole: { x: PIP_HOME.x - 0.3, z: PIP_HOME.z + 1.7, y: 1 },
};
/** Duy goes with you, from one of these to the other. */
const DUY: Record<'bridge' | 'camera', Stand> = {
    bridge: { x: 65.4, z: -40.6, face: -0.4 },
    camera: { x: 58, z: -34.2, face: 0 },
};
const PIP: Stand = { x: PIP_HOME.x - 1.5, z: PIP_HOME.z + 0.9, face: -0.3 };
const LAM: Stand = { x: 62.8, z: -34.6, face: -0.2 };
const AT_ASHES: Spot = { x: ASHES.x, z: ASHES.z + 1.2 };
/** In the end, in front of the bridge that never fell. */
const LAST = {
    you: { x: 64.4, z: -41.2, face: 0 },
    duy: { x: 62.6, z: -41.8, face: 0.3 },
    lam: { x: 66.4, z: -41.9, face: -0.3 },
};
/** Seconds you see what would have come of it. */
const SEES = 5;

export function createRun(start: Game, emit: (event: Event) => void) {
    const hand = createHand(start, store.save, emit);
    const game = () => hand.game;
    /** What you look at right now. */
    let looking: ClueId | undefined;
    /** The four things hang over the ashes, and you choose. */
    let choosing = false;
    /** What would have come of a change, for a moment. */
    let other: { id: LinkId; left: number } | undefined;
    let night: Night | undefined;
    let muttered = false;
    /** 0 the bridge is there, 1 he looks at the hill, 2 the ticket is gone. */
    let last: number | undefined;
    const duy = person(DUY.bridge);
    const pip = person(PIP);
    const lam = person(LAM);
    /** As they were last night. */
    const ghost = person({ x: 66.4, z: -34, face: 0.6 });
    const runner = person({ x: 50, z: -36, face: 1.6 });

    const found = () => game().found.length === CLUES.length;
    const sorted = () => game().sorry.length === SORRY.length;
    const spot = (id: SorryId): Stand =>
        id === 'duy' ? duy : id === 'pip' ? pip : lam;

    const walk = createWalker<Near>(map, emit, {
        at: start.found.length ? { x: 62, z: -36 } : START,
        *targets() {
            if (
                hand.asking ||
                looking ||
                choosing ||
                other ||
                hand.waits ||
                last !== undefined
            )
                return;
            if (night) {
                const id = night.next;
                yield {
                    kind: 'night',
                    id,
                    ...PLACES[id],
                    y: id === 'hook' ? 1.7 : 0.9,
                    word: {
                        hook: { en: 'Hang the lantern', vi: 'Treo đèn' },
                        water: { en: 'Get water', vi: 'Múc nước' },
                        fire: { en: 'Pour', vi: 'Tưới' },
                    }[id],
                    tells: true,
                };
                return;
            }
            const now = game();
            if (!found()) {
                for (const id of CLUES)
                    if (!now.found.includes(id))
                        yield {
                            kind: 'clue',
                            id,
                            ...CLUE_SPOTS[id],
                            word: clues[id].word,
                            tells: true,
                        };
                return;
            }
            const needy = sorted() && !now.nuts && !now.open;
            for (const id of SORRY) {
                const wants = now.honey
                    ? !now.sorry.includes(id)
                    : id === 'pip';
                if (!wants && !needy) continue;
                const { x, z } = spot(id);
                yield {
                    kind: 'sorry',
                    id,
                    // Beside them, so you see both faces
                    x: x - 0.95,
                    z: z + 0.45,
                    y: id === 'pip' ? 1 : 1.6,
                    word: now.honey
                        ? 'talk'
                        : { en: 'Give the honey', vi: 'Đưa mật ong' },
                    tells: true,
                };
            }
            if (sorted() && (now.nuts || now.open))
                yield {
                    kind: 'ashes',
                    ...AT_ASHES,
                    y: 0.8,
                    word: now.open
                        ? { en: 'Back into last night', vi: 'Vào lại đêm qua' }
                        : { en: 'Change last night', vi: 'Sửa đêm qua' },
                    tells: true,
                };
        },
        act(near) {
            if (near.kind === 'clue') {
                looking = near.id;
                hand.effect(near.id === 'flag' ? 'radio' : 'wood', walk.you);
                hand.say([clues[near.id].line]);
                emit({ type: 'changed' });
            }
            if (near.kind === 'sorry') talk(near.id);
            if (near.kind === 'ashes') {
                if (game().open) enter();
                else choosing = true;
                emit({ type: 'changed' });
            }
            if (near.kind === 'night') work(near.id);
        },
    });
    const { you } = walk;
    you.face = start.found.length ? Math.PI : START.face;

    /* What they are sorry about */

    function talk(id: SorryId) {
        if (!game().honey) {
            hand.say([said.nuts]);
            hand.effect('munch', pip);
            hand.then(() => hand.change({ honey: true }));
            return;
        }
        const again = game().sorry.includes(id);
        hand.ask(sorry[id], {
            first: !game().sorry.length,
            right() {
                hand.effect('magic', spot(id));
                hand.change(
                    again
                        ? { nuts: 1 }
                        : {
                              sorry: [...game().sorry, id],
                              nuts: game().nuts + 1,
                          },
                );
                if (sorted())
                    hand.then(
                        () => hand.hint(again ? hints.more : hints.ready),
                        { least: 3.5 },
                    );
            },
        });
    }

    /* One of four things could have been different */

    function see(id: LinkId) {
        const { result, why } = links[id];
        other = { id, left: SEES };
        hand.change({ nuts: game().nuts - 1, tried: [...game().tried, id] });
        hand.effect('past', ASHES);
        if (id === 'call')
            Object.assign(runner, person({ x: 50, z: -36, face: 1.6 }));
        hand.then(
            () => {
                if (!result || !why) return;
                hand.hint(why);
            },
            { least: 2.5 },
        );
    }

    /* A minute in last night */

    function enter() {
        emit({ type: 'cut' });
        hand.effect('past', you);
        walk.put({ x: 61.4, z: -34.4 }, 0);
        night = createNight(MINUTE, (what) => {
            if (what === 'warn') {
                hand.effect('gust', you);
                if (!muttered || !game().missed.wind) {
                    muttered = true;
                    hand.say([said.tent]);
                }
            }
            if (what === 'dry') hand.mark('wind', true, hints.dry);
            if (what === 'spilled') {
                hand.effect('splash', you);
                emit({ type: 'shock' });
                hand.mark('wind', false, hints.spilled);
            }
            if (what === 'late') {
                night = undefined;
                emit({ type: 'cut' });
                walk.put({ x: 61.4, z: -36.4 }, Math.PI);
                hand.hint(hints.late);
            }
        });
        hand.hint(hints.night);
        emit({ type: 'changed' });
    }
    function work(id: NightPlace) {
        if (!night) return;
        if (id === 'hook') {
            night.hang();
            hand.effect('open', you);
            hand.hint(hints.hung);
        }
        if (id === 'water') {
            night.scoop();
            hand.effect('scoop', you);
        }
        if (id === 'fire') {
            night.pour();
            hand.effect('douse', ASHES);
            const doused = game().doused + 1;
            hand.change({ doused });
            if (doused < POURS) hand.hint(hints.smaller);
            else {
                hand.mark('fire', true, hints.out);
                // A breath, to see that it is out
                hand.then(finale, { least: 2.2 });
            }
        }
        emit({ type: 'changed' });
    }
    function finale() {
        night = undefined;
        last = 0;
        emit({ type: 'cut' });
        walk.put(LAST.you, 0);
        Object.assign(duy, person(LAST.duy));
        Object.assign(lam, person(LAST.lam));
        hand.say(said.fixed);
        hand.then(
            () => {
                last = 1;
                emit({ type: 'changed' });
                hand.say([said.tree]);
                hand.then(() => {
                    last = 2;
                    hand.effect('rustle', you);
                    emit({ type: 'shock' });
                    hand.say([said.gone]);
                    hand.then(() => {
                        hand.change({ end: true });
                        emit({ type: 'over' });
                    });
                });
            },
            { most: 24 },
        );
    }
    // The page was loaded again after the fire was out.
    if (start.doused >= POURS && !start.end) hand.then(finale, { least: 0.3 });

    /** Everybody where they belong, as long as nobody asks for them somewhere else. */
    function company(dt: number) {
        if (last !== undefined || start.end) {
            for (const who of [duy, lam]) lookAt(who, you, dt, 0.7);
            return;
        }
        const to =
            away(you, DUY.camera) < away(you, DUY.bridge)
                ? DUY.camera
                : DUY.bridge;
        if (away(duy, to) > 0.1) walkTo(duy, to, 3.4, dt);
        else lookAt(duy, you, dt);
        lookAt(pip, you, dt);
        lookAt(lam, you, dt);
        if (other?.id === 'call')
            walkTo(runner, { x: 63.4, z: -41.6 }, 4.4, dt);
        if (night) {
            // He films the stars, and does not look where he goes.
            const t = walk.clock * 0.25;
            walkTo(
                ghost,
                {
                    x: 66.6 + Math.sin(t) * 2,
                    z: -33 + Math.cos(t * 1.3) * 1.6,
                },
                0.7,
                dt,
            );
        }
    }

    return {
        walk,
        you,
        hand,
        duy,
        pip,
        lam,
        ghost,
        runner,
        get game() {
            return game();
        },
        get looking() {
            return looking;
        },
        /** Puts what you have just heard into the evening. */
        place(at: number) {
            if (!looking) return;
            const id = looking;
            const right = clues[id].at === at;
            hand.mark(
                `clue ${id}`,
                right,
                right ? clues[id].why : clues[id].no,
            );
            if (!right) return;
            looking = undefined;
            hand.change({ found: [...game().found, id] });
            if (found()) hand.then(() => hand.hint(hints.chain), { least: 5 });
        },
        /** Heard too fast? */
        repeat() {
            if (looking) hand.say([clues[looking].line]);
        },
        get choosing() {
            return choosing;
        },
        /** One of the four things over the ashes, or none of them. */
        choose(id?: LinkId) {
            choosing = false;
            emit({ type: 'changed' });
            if (!id || game().tried.includes(id)) return;
            const { ask, result } = links[id];
            hand.ask(
                { ...ask, reply: result },
                {
                    first: !game().tried.length,
                    right() {
                        if (result) return see(id);
                        hand.change({ open: true, nuts: game().nuts - 1 });
                        hand.then(enter, { least: 2.5 });
                    },
                    wrong: () => hand.effect('fizz', ASHES),
                },
            );
        },
        get other() {
            return other?.id;
        },
        get night() {
            return night;
        },
        get last() {
            return last;
        },
        /** She comes herself when everything is clear. */
        get lamIsHere() {
            return found() && !night;
        },
        timed: (on: boolean) => hand.setTimed(on),
        talks: (on: boolean) => hand.speaks(on),
        step(keys: Keys, dt: number) {
            const time = Math.min(dt, 0.05);
            hand.step(time);
            company(time);
            if (other && (other.left -= time) <= 0) {
                other = undefined;
                hand.effect('open', ASHES);
                emit({ type: 'changed' });
                if (!game().nuts) hand.hint(hints.empty);
            }
            const still =
                looking ||
                choosing ||
                other ||
                hand.asking ||
                last !== undefined;
            walk.step(still || hand.waits ? STILL : keys, time);
            if (night && !hand.waits) night.step(time, you, hand.timed);
            walk.look();
        },

        get goal() {
            const now = game();
            if (now.end || last !== undefined) return;
            if (night)
                return {
                    hook: goals.lantern,
                    water: goals.water,
                    fire: goals.fire(now.doused),
                }[night.next];
            if (!found()) return goals.find(now.found.length);
            if (!now.honey) return goals.pip;
            if (!sorted()) return goals.sorry(now.sorry.length);
            if (now.open) return goals.again;
            return now.nuts ? goals.change : goals.nut;
        },
        quest,
        get mark() {
            const now = game();
            if (
                hand.asking ||
                looking ||
                choosing ||
                other ||
                hand.waits ||
                last !== undefined ||
                now.end
            )
                return;
            if (night) {
                const id = night.next;
                return { ...PLACES[id], y: id === 'hook' ? 2.1 : 1.2 };
            }
            if (!found()) {
                const id = CLUES.find((each) => !now.found.includes(each))!;
                const at = CLUE_SPOTS[id];
                return { ...at, y: at.y + 0.3 };
            }
            if (!now.honey) return { x: pip.x, y: 1.2, z: pip.z };
            if (!sorted()) {
                const id = SORRY.find((each) => !now.sorry.includes(each))!;
                const { x, z } = spot(id);
                return { x, y: id === 'pip' ? 1.2 : 1.9, z };
            }
            if (now.nuts || now.open) return { ...ASHES, y: 0.9 };
            return { x: pip.x, y: 1.2, z: pip.z };
        },
        get busy() {
            return !!(
                hand.asking ||
                looking ||
                choosing ||
                other ||
                last !== undefined
            );
        },
        get done() {
            return game().end;
        },
        get isNew() {
            return !game().found.length && !Object.keys(game().missed).length;
        },
        get shot(): Run['shot'] {
            if (last !== undefined || start.end)
                return {
                    still: {
                        from:
                            last === 1
                                ? { x: 62, y: 2.2, z: -37.6 }
                                : { x: 66, y: 3.6, z: -35.2 },
                        at:
                            last === 1
                                ? { x: 64, y: 1.3, z: -45 }
                                : { x: 64.4, y: 0.3, z: -43.4 },
                    },
                };
            if (
                looking === 'sign' ||
                looking === 'hole' ||
                looking === 'camera'
            )
                return { talk: looking === 'hole' ? pip : duy };
            if (looking === 'flag')
                return {
                    still: {
                        from: { x: 55.4, y: 4.6, z: -28.6 },
                        at: { x: 53.5, y: 0.9, z: -38.6 },
                    },
                };
            const asking = SORRY.find((id) => sorry[id] === hand.asking);
            if (asking) return { talk: spot(asking) };
            if (choosing || other || hand.asking)
                return {
                    still: {
                        from: { x: 63, y: 6.4, z: -29.6 },
                        at: { x: 60.8, y: 0.2, z: -37.6 },
                    },
                };
            return night ? { zoom: 1.12 } : undefined;
        },
        get sky() {
            return night ? SKIES.night : SKIES.late;
        },
        get tune() {
            return night || other ? 'past' : 'forest';
        },
        nudge() {
            if (!found())
                return bu(
                    'Somebody here must know something.',
                    'Ở đây chắc có ai biết gì đó.',
                );
        },
        hidesMeaning(line: Line) {
            const id = CLUES.find((each) => clues[each].line.en === line.en);
            if (id) return !game().found.includes(id);
            return line.en === said.tent.en && !game().missed.wind;
        },
        things: () =>
            night ? [{ x: ASHES.x, y: 0.5, z: ASHES.z, size: 0.8 }] : [],
        save: hand.save,
        probe: () => ({
            game: game(),
            asking: hand.asking?.id,
            talks: hand.talks,
            waits: hand.waits,
            note: hand.note,
            looking,
            choosing,
            other: other?.id,
            last,
            night: night && {
                left: night.left,
                wind: night.wind,
                full: night.full,
                next: night.next,
            },
            times: TIMES,
            bridge: BRIDGE,
        }),
    };
}
export type CampRun = ReturnType<typeof createRun>;
