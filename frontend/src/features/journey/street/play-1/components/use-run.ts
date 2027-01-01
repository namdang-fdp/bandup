import { useEffect, useState, useSyncExternalStore } from 'react';
import type { StreetState } from '../../engine/state';
import { loadMeanings } from '../../logic/save';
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

/** Whether you want to see the Vietnamese. The street keeps that; it is looked up now and then. */
const sometimes = (tell: () => void) => {
    const timer = setInterval(tell, 300);
    return () => clearInterval(timer);
};
export const useMeanings = () =>
    useSyncExternalStore(sometimes, loadMeanings, () => true);
