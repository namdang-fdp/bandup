import { useSyncExternalStore } from 'react';
import { serverNow } from '../api/attempts';

function subscribe(listener: () => void) {
    const timer = setInterval(listener, 500);
    // A sleeping tab does not tick, so it looks at the clock as soon as it wakes.
    document.addEventListener('visibilitychange', listener);
    return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', listener);
    };
}
const never = () => () => {};

const secondsTo = (moment: string | null) =>
    moment === null
        ? null
        : Math.max(0, Math.ceil((Date.parse(moment) - serverNow()) / 1000));

/** Seconds left on the clock of the server. Null without a deadline. */
export const useCountdown = (deadlineAt: string | null) =>
    useSyncExternalStore(deadlineAt ? subscribe : never, () =>
        secondsTo(deadlineAt),
    );

/** Renders only once, when the moment comes. */
export const useIsPast = (moment: string | null) =>
    useSyncExternalStore(
        moment ? subscribe : never,
        () => secondsTo(moment) === 0,
    );
