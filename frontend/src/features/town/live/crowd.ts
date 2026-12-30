import type { PlaceName } from '../engine/walk';

/** Where somebody is and what their body does, as it travels. */
export type Spot = {
    place: PlaceName;
    x: number;
    z: number;
    face: number;
    pace: number;
    air: number;
    seat: boolean;
};
type Sample = Spot & { at: number };

/** One person in a people frame. */
export type Walker = Omit<Spot, 'place'> & {
    id: string;
    place: Uppercase<PlaceName>;
    gone?: boolean;
};

/** Milliseconds: how far behind they are drawn, so there is nearly always a next step to go to. */
export const BEHIND = 250;
/** Between two frames of the server. */
export const TICK = 200;
/** Without news for so long somebody stops, wherever they were going. */
const STILL = 1_000;
/** Metres nobody walks between two frames: they went through a door, or came back. */
const LEAP = 3;

/** The short way round. */
const turn = (from: number, to: number) =>
    Math.atan2(Math.sin(to - from), Math.cos(to - from));

function between(a: Sample, b: Sample, now: number): Spot {
    if (a.place !== b.place || Math.hypot(b.x - a.x, b.z - a.z) > LEAP)
        return a;
    const t = (now - a.at) / (b.at - a.at);
    const mix = (from: number, to: number) => from + (to - from) * t;
    return {
        place: a.place,
        x: mix(a.x, b.x),
        z: mix(a.z, b.z),
        face: a.face + turn(a.face, b.face) * t,
        pace: mix(a.pace, b.pace),
        air: mix(a.air, b.air),
        seat: a.seat,
    };
}

/** The others in the alley, a moment ago. Read every frame, so nothing here renders the page. */
export function createCrowd(now: () => number = () => performance.now()) {
    const tracks = new Map<string, Sample[]>();
    const listeners = new Set<() => void>();
    /** Who is there. A new array whenever that changes, and only then. */
    let ids: readonly string[] = [];

    function changed() {
        ids = [...tracks.keys()].sort();
        for (const listener of listeners) listener();
    }

    return {
        hear(walkers: readonly Walker[], except?: string) {
            const at = now();
            const before = tracks.size;
            let left = false;
            for (const { id, gone, place, ...spot } of walkers) {
                if (id === except) continue;
                if (gone) {
                    left = tracks.delete(id) || left;
                    continue;
                }
                const next = {
                    ...spot,
                    place: place.toLowerCase() as PlaceName,
                    at,
                };
                const track = tracks.get(id);
                const last = track?.at(-1);
                if (!track || !last) {
                    tracks.set(id, [next]);
                    continue;
                }
                // They stood still until just now, or the first step would take as long as they did.
                if (at - last.at > 2 * TICK)
                    track.push({ ...last, at: at - TICK });
                track.push(next);
                // One older than the moment that is drawn is enough.
                while (track.length > 2 && track[1].at < at - 4 * BEHIND)
                    track.shift();
            }
            if (left || tracks.size !== before) changed();
        },
        clear() {
            if (!tracks.size) return;
            tracks.clear();
            changed();
        },
        /** Where to draw somebody. */
        spot(id: string): Spot | undefined {
            const track = tracks.get(id);
            if (!track) return;
            const time = now() - BEHIND;
            const next = track.findIndex(({ at }) => at > time);
            if (next > 0) return between(track[next - 1], track[next], time);
            if (next === 0) return track[0];
            const last = track[track.length - 1];
            return time - last.at > STILL ? { ...last, pace: 0, air: 0 } : last;
        },
        ids: () => ids,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
    };
}

export type Crowd = ReturnType<typeof createCrowd>;

const cut = (value: number, digits: number) => Number(value.toFixed(digits));

/** What the others need to know, short enough that standing still changes nothing. */
export const toSpot = (
    place: PlaceName,
    me: {
        x: number;
        z: number;
        face: number;
        pace: number;
        air: number;
        seat?: unknown;
    },
): Spot => ({
    place,
    x: cut(me.x, 2),
    z: cut(me.z, 2),
    face: cut(turn(0, me.face), 2),
    pace: cut(me.pace, 1),
    // Jumping ends below 0.5 m; the server refuses more than one.
    air: cut(Math.min(1, me.air), 2),
    seat: !!me.seat,
});

export const sameSpot = (a: Spot, b: Spot) =>
    (Object.keys(a) as (keyof Spot)[]).every((key) => a[key] === b[key]);
