import { useCallback, useEffect, useRef, useState } from 'react';
import type { TownState } from '../engine/town';
import type { PlaceName } from '../engine/walk';

/** Long enough for the page to go dark, so nobody sees one place turn into the other. */
const DARK = 250;

/** The way through a door: the page goes dark, you are elsewhere, and it lights up again. */
export function useDoor(town: TownState) {
    const [leaving, setLeaving] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(
        () => () => {
            clearTimeout(timer.current);
            timer.current = undefined;
        },
        [],
    );

    const go = useCallback(
        (to: PlaceName) => {
            if (timer.current) return;
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
                town.enter(to);
                return;
            }
            setLeaving(true);
            timer.current = setTimeout(() => {
                timer.current = undefined;
                town.enter(to);
                setLeaving(false);
            }, DARK);
        },
        [town],
    );
    return { leaving, go };
}
