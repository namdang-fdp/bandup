/** Searching the shop behind Nam's back: the rules, without anything to see. */
import type { ItemId, Question } from '../data/mission';
import type { Spot } from '../data/map';

/** Every time of the search, in seconds, in one place to tune them. */
export const TIMES = {
    /** How long a thing takes to search. */
    search: 2.4,
    /** Nam works for so long, at least and at most. */
    work: [4, 5.4],
    /** He stops and listens: time to let go. */
    notice: 1,
    look: 1.9,
    /** At the counter after the bell. */
    lured: 6,
    /** You are in his sight for so long before he knows what you do. */
    seen: 0.3,
    /** The tape may be pulled for so long without a break. */
    tape: 0.85,
    tiles: 25,
    tag: 15,
} as const;
/** With so many he asks you to leave. */
export const MOST_DOUBT = 3;
/** He notices you this near, wherever he looks. */
export const NEAR = 1.3;
/** Half of how wide he sees, as a cosine: less on the way, with a box in his arms. */
const WIDE = Math.cos(1.3);
const AHEAD = Math.cos(0.8);
/** The screen of the phone lights up: he works less long when he is this near. */
export const SHINE = { near: 2.8, quicker: 1.7 };
/** You wait at something he can see: he is done sooner, so you never wait long. */
export const WAITING = 3.5;

export type Post = 'shelf' | 'counter' | 'door';
export const POSTS: readonly Post[] = ['shelf', 'counter', 'door'];
export type Phase =
    /** On his way, looking ahead. */
    | 'walk'
    /** Busy, with his eyes on it. */
    | 'work'
    /** He has heard something and is about to turn round. */
    | 'notice'
    | 'look'
    /** The bell has called him to the counter. */
    | 'lured'
    /** Next to his bag, until something calls him away. */
    | 'guard';
export type Watch = { phase: Phase; left: number; post: Post };

/** Whether Nam sees a spot. `face` is the way he looks. */
export function sees(
    phase: Phase,
    nam: Spot & { face: number },
    spot: Spot,
): boolean {
    if (phase === 'look' || phase === 'guard') return true;
    // The second in which you may still let go
    if (phase === 'notice') return false;
    const [dx, dz] = [spot.x - nam.x, spot.z - nam.z];
    const far = Math.hypot(dx, dz);
    if (far < NEAR) return true;
    const cos = (dx * Math.sin(nam.face) + dz * Math.cos(nam.face)) / far;
    return cos > (phase === 'walk' ? AHEAD : WIDE);
}

type World = {
    /** He is where he wants to be. */
    there: boolean;
    /** The bag is all he cares about now. */
    guards: boolean;
    /** Somebody talks: he says nothing, so he does not move on either. */
    talks: boolean;
    /** You stand at something he can see from here. */
    waits: boolean;
    /** Whether something that is left to search is out of his sight at this post. */
    frees: (post: Post) => boolean;
    random: () => number;
};

const between = ([low, high]: readonly [number, number], k: number) =>
    low + (high - low) * k;

/** Another place, and never one from where he sees everything you still need. */
export function pickPost(now: Post, { frees, random }: World): Post {
    const good = POSTS.filter((post) => post !== now && frees(post));
    return good[Math.floor(random() * good.length)] ?? now;
}

/** What Nam does next. */
export function tick(watch: Watch, dt: number, world: World): Watch {
    const { phase, post } = watch;
    if (phase === 'guard') return watch;
    if (phase === 'walk') {
        if (!world.there) return watch;
        if (world.guards) return { ...watch, phase: 'guard', left: 0 };
        return {
            ...watch,
            phase: 'work',
            left: between(TIMES.work, world.random()),
        };
    }
    if (phase === 'lured' && !world.there) return watch;
    const left = watch.left - dt;
    if (left > 0) return { ...watch, left };
    // Then he just goes: another look round would only make you wait.
    if (phase === 'work' && world.waits)
        return { phase: 'walk', left: 0, post: pickPost(post, world) };
    if (phase === 'work' || phase === 'lured')
        return { ...watch, phase: 'notice', left: TIMES.notice };
    if (phase === 'notice')
        return { ...watch, phase: 'look', left: TIMES.look };
    if (world.guards) return { ...watch, phase: 'walk', left: 0 };
    if (world.talks && world.frees(post))
        return {
            ...watch,
            phase: 'work',
            left: between(TIMES.work, world.random()),
        };
    return { phase: 'walk', left: 0, post: pickPost(post, world) };
}

/** Something was loud: he turns round now. */
export const hear = (watch: Watch): Watch =>
    watch.phase === 'look' ||
    watch.phase === 'notice' ||
    watch.phase === 'guard'
        ? watch
        : { ...watch, phase: 'notice', left: TIMES.notice * 0.8 };

export type Search = {
    /** How much of each thing is done, from 0 to 1. */
    done: Partial<Record<ItemId, number>>;
    /** Seconds without letting go. */
    pull: number;
    /** Seconds in Nam's sight. */
    seen: number;
};
export const untouched = (): Search => ({ done: {}, pull: 0, seen: 0 });

/** One moment of holding E at a thing. */
export function search(
    now: Search,
    id: ItemId,
    seen: boolean,
    dt: number,
): { search: Search; result?: 'caught' | 'found' | 'loud' } {
    const watched = seen ? now.seen + dt : 0;
    if (watched >= TIMES.seen)
        return {
            search: { ...untouched(), done: { ...now.done, [id]: 0 } },
            result: 'caught',
        };
    const part = Math.min(1, (now.done[id] ?? 0) + dt / TIMES.search);
    const pull = now.pull + dt;
    const next = { done: { ...now.done, [id]: part }, pull, seen: watched };
    if (part === 1) return { search: next, result: 'found' };
    const loud = id === 'tape' && now.pull < TIMES.tape && pull >= TIMES.tape;
    return { search: next, result: loud ? 'loud' : undefined };
}
/** What is done stays done. */
export const letGo = ({ done }: Search): Search => ({
    done,
    pull: 0,
    seen: 0,
});

export const doubt = (level: number, by: 1 | -1) =>
    Math.max(0, Math.min(MOST_DOUBT, level + by));

export type Limit = { total: number; left: number };
/** How long you have for a question. The first one of all takes as long as you like. */
export function limitOf(
    { start }: Question,
    first: boolean,
    timed: boolean,
): Limit | undefined {
    if (first || !timed) return;
    const total = start ? TIMES.tag : TIMES.tiles;
    return { total, left: total };
}
/** `over` is true once. After that there is no limit any more. */
export function count(
    limit: Limit | undefined,
    dt: number,
): { limit?: Limit; over: boolean } {
    if (!limit) return { over: false };
    const left = limit.left - dt;
    return left > 0
        ? { limit: { ...limit, left }, over: false }
        : { over: true };
}
