import { useLocale } from 'next-intl';
import { useEffect, useEffectEvent, useState } from 'react';
import type { Text } from '../../../data/types';
import { useFrames } from '../../../street/hooks/use-frames';

/** Reads the run before every picture, and draws again when one of these has changed. */
export function useWatch(read: () => readonly unknown[]) {
    const [now, setNow] = useState(read);
    useFrames(() => {
        const next = read();
        if (next.some((each, i) => each !== now[i])) setNow(next);
    });
}

export function useWords() {
    const locale = useLocale() === 'en' ? 'en' : 'vi';
    return (words: Text) => words[locale];
}

/** Keys of a panel. They rest while something covers the game. */
export function useKeys(press: (code: string) => void, covered: boolean): void {
    const hear = useEffectEvent((event: KeyboardEvent) => {
        if (event.ctrlKey || event.altKey || event.metaKey) return;
        if (event.repeat || covered) return;
        press(event.code);
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => hear(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
}
/** A key that does something for as long as you hold it. */
export function useHeld(
    code: string,
    hold: (on: boolean) => void,
    covered: boolean,
): void {
    const set = useEffectEvent(hold);
    useEffect(() => {
        if (covered) return set(false);
        const down = (event: KeyboardEvent) => {
            if (event.code === code && !event.repeat) set(true);
        };
        const up = (event: KeyboardEvent) => {
            if (event.code === code) set(false);
        };
        const stop = () => set(false);
        window.addEventListener('keydown', down);
        window.addEventListener('keyup', up);
        window.addEventListener('blur', stop);
        return () => {
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', stop);
        };
    }, [code, covered]);
}
export const digitOf = (code: string) => {
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    return digit ? Number(digit[1]) - 1 : undefined;
};
