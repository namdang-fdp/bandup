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
export const digitOf = (code: string) => {
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(code);
    return digit ? Number(digit[1]) - 1 : undefined;
};
