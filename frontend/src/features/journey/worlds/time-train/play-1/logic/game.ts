/** What is kept of chapter 1, and its rules without anything to see. */
import { createStore } from '../../../../street/logic/save';
import { away, type Spot } from '../../../../street/logic/spot';
import { AN, CLOCK, TABLES } from '../../place/map';
import { PHOTOS, WITNESSES, type PhotoId, type Witness } from '../data/talk';

export type Stage =
    /** To the clock, the tunnel, and back to five o'clock. */
    'tour' | 'ask' | 'borrow' | 'photos' | 'review' | 'done';
export type Tunnel = {
    v: number;
    time: number;
    stage: Stage;
    asked: readonly Witness[];
    photos: readonly PhotoId[];
    /** Whether you hold the camera. */
    camera: boolean;
    /** Tunnels without all the photos. */
    failed: number;
    missed: Record<string, number>;
};
export const fresh = (): Tunnel => ({
    v: 1,
    time: 0,
    stage: 'tour',
    asked: [],
    photos: [],
    camera: false,
    failed: 0,
    missed: {},
});
export const store = createStore(fresh, 'time-train/play-1');

export const miss = <G extends { missed: Record<string, number> }>(
    game: G,
    id: string,
): G => ({
    ...game,
    missed: { ...game.missed, [id]: (game.missed[id] ?? 0) + 1 },
});
export function heard(game: Tunnel, who: Witness): Tunnel {
    if (game.stage !== 'ask' || game.asked.includes(who)) return game;
    const asked = [...game.asked, who];
    return {
        ...game,
        asked,
        stage: asked.length === WITNESSES.length ? 'borrow' : 'ask',
    };
}

export const FLASHES = 3;
/** You see them in the flash from this far away, in metres. */
const NEAR = 2.7;
/** Seconds after the lights went out. The noise comes at `at`. */
export const MOMENTS: Record<
    PhotoId,
    { spot: Spot; at: number; from: number; to: number }
> = {
    hand: { spot: { x: CLOCK.x, z: -0.9 }, at: 3, from: 2.9, to: 6.4 },
    slip: { spot: { x: TABLES[1].x, z: -0.3 }, at: 8, from: 7.9, to: 11.4 },
    box: { spot: { x: AN.x + 0.3, z: -0.7 }, at: 14, from: 13.9, to: 17.6 },
};
export type Flash =
    | { kind: 'photo'; id: PhotoId }
    | { kind: 'early' | 'late' | 'place'; id?: PhotoId };
/** What the camera sees at this spot, so many seconds after the lights went out. */
export function flash(game: Tunnel, you: Spot, seconds: number): Flash {
    const open = PHOTOS.filter((id) => !game.photos.includes(id));
    const now = open.find(
        (id) => seconds >= MOMENTS[id].from && seconds <= MOMENTS[id].to,
    );
    if (now)
        return away(you, MOMENTS[now].spot) < NEAR
            ? { kind: 'photo', id: now }
            : { kind: 'place', id: now };
    // What happens here, or else the next thing of all
    const here = open.find((id) => away(you, MOMENTS[id].spot) < NEAR);
    const id = here ?? open.find((each) => seconds < MOMENTS[each].from);
    return id && seconds < MOMENTS[id].from
        ? { kind: 'early', id }
        : { kind: 'late', id: id ?? open.at(-1) };
}
export function keep(game: Tunnel, id: PhotoId): Tunnel {
    if (game.photos.includes(id)) return game;
    const photos = PHOTOS.filter(
        (each) => each === id || game.photos.includes(each),
    );
    return { ...game, photos };
}
