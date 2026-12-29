import { useEffect, useEffectEvent } from 'react';

/** What a key does, or nothing when it is not one of the page. */
type Shortcut = (event: KeyboardEvent) => (() => void) | undefined;

/**
 * Shortcuts that work wherever the focus is. A dialog, an input method and whatever handled the
 * key already come first. A key that is held down acts once.
 */
export function useKeys(shortcut: Shortcut) {
    const onKey = useEffectEvent((event: KeyboardEvent) => {
        if (
            event.defaultPrevented ||
            event.isComposing ||
            within(event, '[role=dialog], [role=alertdialog]')
        )
            return;
        const act = shortcut(event);
        if (!act) return;
        // Also keeps a letter out of the box that opens because of it.
        event.preventDefault();
        if (!event.repeat) act();
    });
    useEffect(() => {
        const listen = (event: KeyboardEvent) => onKey(event);
        window.addEventListener('keydown', listen);
        return () => window.removeEventListener('keydown', listen);
    }, []);
}

/** The window itself is no element. */
export const within = ({ target }: Event, selector: string) =>
    target instanceof Element && !!target.closest(selector);

/** This key and no other with it, so Ctrl + R still loads the page again. */
export const isPlain = (event: KeyboardEvent, key: string) =>
    event.key.toLowerCase() === key &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.shiftKey;
