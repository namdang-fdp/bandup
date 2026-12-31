import { useSyncExternalStore } from 'react';

/** A value outside React that components can follow. */
export function createStore<T>(value: T) {
    const listeners = new Set<() => void>();
    return {
        get: () => value,
        set(next: T) {
            if (Object.is(next, value)) return;
            value = next;
            for (const listener of [...listeners]) listener();
        },
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => void listeners.delete(listener);
        },
    };
}
export type Store<T> = ReturnType<typeof createStore<T>>;

export const useStore = <T>({ subscribe, get }: Store<T>) =>
    useSyncExternalStore(subscribe, get, get);
