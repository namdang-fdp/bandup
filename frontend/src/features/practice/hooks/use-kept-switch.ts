import { useState } from 'react';

function read(key: string, start: boolean) {
    try {
        const value = localStorage.getItem(key);
        return value === null ? start : value === 'on';
    } catch {
        return start;
    }
}

/** On or off, and still the same at the next visit of this browser. Not for the server to draw. */
export function useKeptSwitch(name: string, start: boolean) {
    const key = `bandup.${name}`;
    const [on, setOn] = useState(() => read(key, start));
    return [
        on,
        (next: boolean) => {
            setOn(next);
            try {
                localStorage.setItem(key, next ? 'on' : 'off');
            } catch {
                // It holds for this visit.
            }
        },
    ] as const;
}
