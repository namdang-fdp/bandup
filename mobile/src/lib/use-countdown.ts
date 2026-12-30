import { useCallback, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { secondsTo } from './server-clock';

function subscribe(listener: () => void) {
    const timer = setInterval(listener, 500);
    // Timers stand still while the app is in the background.
    const state = AppState.addEventListener('change', listener);
    return () => {
        clearInterval(timer);
        state.remove();
    };
}
const never = () => () => {};

/** Seconds left on the clock of the server. Null without a deadline. */
export const useCountdown = (moment: string | null) =>
    useSyncExternalStore(
        moment ? subscribe : never,
        useCallback(() => moment && secondsTo(moment), [moment]),
    ) as number | null;

/** Draws the screen again only once, when the moment comes. */
export const useIsPast = (moment: string | null) =>
    useSyncExternalStore(
        moment ? subscribe : never,
        useCallback(() => !!moment && secondsTo(moment) === 0, [moment]),
    );
