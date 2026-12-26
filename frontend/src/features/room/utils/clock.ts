import type { Timer } from '../api/study';

/** What the clock shows at a moment of the server's time. */
export function readClock(timer: Timer, now: number) {
    const elapsed =
        timer.elapsedMillis +
        (timer.runningSince ? now - Date.parse(timer.runningSince) : 0);
    if (timer.mode === 'FREE') {
        const seconds = Math.max(0, Math.floor(elapsed / 1000));
        return { seconds, share: 0 };
    }
    const total = timer.phaseSeconds * 1000;
    const left = Math.min(total, Math.max(0, total - elapsed));
    return {
        // Rounded up: a new clock shows 25:00, and 0:00 only when the phase is over.
        seconds: Math.ceil(left / 1000),
        /** How much of the phase is left, from 1 to 0. */
        share: left / total,
    };
}

/** 18:24, and 1:05:00 from an hour on. */
export function clockText(seconds: number) {
    const pad = (n: number) => String(n).padStart(2, '0');
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    return hours
        ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}`
        : `${pad(minutes)}:${pad(seconds % 60)}`;
}

export type Span = { hours: number; minutes: number };
export const toSpan = (seconds: number): Span => ({
    hours: Math.floor(seconds / 3600),
    minutes: Math.floor(seconds / 60) % 60,
});
