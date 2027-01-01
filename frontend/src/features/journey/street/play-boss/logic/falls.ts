/** What the Fox drops on the stage. Its shadow is there first. */
import { away, type Area, type Spot } from '../../logic/spot';

export type Kind = 'bag' | 'cloud' | 'moon';
/** Seconds the shadow is there alone, then the way down. The shadow is never shorter than a second. */
export const SHADOW = 1.15;
export const DROP = 0.35;
/** Seconds it lies there afterwards. */
const LIES = 0.7;
export const DIZZY = 1;
/** Nothing hits you again so soon. */
const SAFE = 1.4;
/** How near it has to come, in metres. */
export const SIZE: Record<Kind, number> = { bag: 0.6, cloud: 0.85, moon: 1.1 };

export type Fall = Spot & { n: number; kind: Kind; time: number };
export type Falls = {
    list: readonly Fall[];
    /** Seconds until the next one. */
    next: number;
    n: number;
    /** Seconds you still see stars, and that nothing can hit you. */
    dizzy: number;
    safe: number;
};
export const clear = (next = 1.5): Falls => ({
    list: [],
    next,
    n: 0,
    dizzy: 0,
    safe: 0,
});
const KINDS: readonly Kind[] = ['bag', 'cloud', 'bag', 'moon', 'cloud'];

/** How far down it is: 1 is in the air, 0 is on the floor. */
export const height = ({ time }: Fall) => {
    const k = Math.max(0, Math.min(1, (time - SHADOW) / DROP));
    return 1 - k * k;
};

export function fall(
    now: Falls,
    /** Seconds between two of them, or none at all. */
    often: number | undefined,
    you: Spot & { face: number; speed: number },
    [x0, x1, z0, z1]: Area,
    dt: number,
    random: () => number,
): { falls: Falls; landed: Fall[]; hit: boolean } {
    let { next, n } = now;
    const landed: Fall[] = [];
    let list = now.list.flatMap((each): Fall[] => {
        const time = each.time + dt;
        const down = SHADOW + DROP;
        if (each.time < down && time >= down) landed.push(each);
        return time < down + LIES ? [{ ...each, time }] : [];
    });
    next -= dt;
    if (often !== undefined && next <= 0) {
        // Where you will be if you just run on, or near it: standing still never helps.
        const ahead = you.speed * (SHADOW + DROP) * 0.7;
        const miss = (random() - 0.5) * 2.2;
        const keep = (at: number, low: number, high: number) =>
            Math.max(low + 0.4, Math.min(high - 0.4, at));
        list = [
            ...list,
            {
                n,
                kind: KINDS[n % KINDS.length],
                time: 0,
                x: keep(you.x + Math.sin(you.face) * ahead + miss, x0, x1),
                z: keep(you.z + Math.cos(you.face) * ahead + miss / 2, z0, z1),
            },
        ];
        n++;
        next = often * (0.8 + random() * 0.4);
    }
    const safe = Math.max(0, now.safe - dt);
    const hit =
        safe === 0 && landed.some((each) => away(each, you) < SIZE[each.kind]);
    return {
        falls: {
            list,
            next: Math.max(0, next),
            n,
            dizzy: hit ? DIZZY : Math.max(0, now.dizzy - dt),
            safe: hit ? SAFE + DIZZY : safe,
        },
        landed,
        hit,
    };
}
/** They go away when somebody has to think. */
export const noMore = (now: Falls): Falls => ({
    ...now,
    list: now.list.filter(({ time }) => time > SHADOW),
    next: 1.2,
});
