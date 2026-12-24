import { useEffect, useEffectEvent } from 'react';

/**
 * Keys that work wherever the focus is, except where the key already means something: typing in a
 * field, pressing a button, or an open menu or dialog. `press` answers true when it used the key.
 */
export function useKeys(press: (key: string) => boolean) {
    const onKey = useEffectEvent((event: KeyboardEvent) => {
        const { key, target } = event;
        if (
            event.defaultPrevented ||
            event.repeat ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            !(target instanceof Element) ||
            target.closest(
                'input, textarea, select, [contenteditable], [role=dialog], [role=alertdialog], [role=menu]',
            ) ||
            ((key === ' ' || key === 'Enter') && target.closest('button, a'))
        )
            return;
        if (press(key)) event.preventDefault();
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => onKey(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
}
