import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Spot } from '../live/crowd';
import { createStroll } from '../live/stroll';

/** Walks the alley with others while the page is open. Without `open` nobody is asked. */
export function useStroll(spot: (() => Spot) | undefined, open: boolean) {
    const [control] = useState(() => createStroll(spot));
    useEffect(() => (open ? control.start() : undefined), [control, open]);
    const { state, visit } = useSyncExternalStore(
        control.subscribe,
        control.now,
        control.now,
    );
    const { crowd, sayings } = control;
    const people = useSyncExternalStore(crowd.subscribe, crowd.ids, crowd.ids);
    return {
        state: open ? state : 'alone',
        visit,
        people,
        crowd,
        sayings,
        seat: control.seat,
        show: control.show,
        enter: control.enter,
    };
}

export type StrollView = ReturnType<typeof useStroll>;
