/** Tomorrow from 8:00 to 9:00. Everybody does what they said: where they are follows from the time. */
import type { AskId } from '../data/talk';

/** Minutes after eight. */
export const HOUR = 60;
/** Seconds of play for one minute: one hour lasts six minutes. */
export const MINUTE = 6;
/** So many times as fast while you hold the key. */
export const FAST = 9;
export const BACK = 10;

/** When you can meet them. */
export const MEETS: Record<AskId, readonly [from: number, to: number]> = {
    khang: [0, 15],
    ngan: [20, 40],
    ba: [40, 50],
};
/** The bus stands there, and then it leaves. Who misses it starts again at 8:40. */
export const BUS_AT = [48, 55] as const;
export const MISSED = 40;
export const BIKES = [2, 38] as const;
export const TRUCK_AT = [35, 52] as const;
/** He can hear you at the front door. */
export const HEARS = [37, 50] as const;
/** Thu calls you. */
export const HURRY = 51;

export const during = (
    time: number,
    [from, to]: readonly [number, number],
): boolean => time >= from && time < to;
/** 0 before, 1 after, and between them on the way. */
export const part = (time: number, from: number, to: number) =>
    Math.max(0, Math.min(1, (time - from) / (to - from)));

export const clockOf = (minutes: number) => {
    const all = Math.floor(8 * 60 + minutes);
    return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, '0')}`;
};
