import { useRef, type RefObject } from 'react';

/**
 * For a dialog without a trigger of its own: gives the focus back to what opened it, or to
 * `instead` when that is gone, as an entry of a closed menu is.
 */
export function useFocusBack(instead?: RefObject<HTMLElement | null>) {
    const opener = useRef<Element | null>(null);
    return {
        onOpenAutoFocus: () => {
            opener.current = document.activeElement;
        },
        onCloseAutoFocus: (event: Event) => {
            const { current } = opener;
            const back =
                current instanceof HTMLElement &&
                current.isConnected &&
                current !== document.body
                    ? current
                    : instead?.current;
            if (!back) return;
            event.preventDefault();
            back.focus();
        },
    };
}
