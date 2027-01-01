import { useEffect, useState, useSyncExternalStore } from 'react';
import type { StreetState } from '../../engine/state';
import { photosOf } from '../engine/photos';
import type { ParcelRun } from '../engine/run';

/** Draws again whenever something on the phone has changed. */
export function usePhone({ listen }: Pick<StreetState<ParcelRun>, 'listen'>) {
    const [, tell] = useState(0);
    useEffect(
        () =>
            listen(({ type }) => {
                if (type === 'phone') tell((n) => n + 1);
            }),
        [listen],
    );
}

export function usePhotos(run: ParcelRun) {
    const { subscribe, get } = photosOf(run);
    return useSyncExternalStore(subscribe, get, get);
}
