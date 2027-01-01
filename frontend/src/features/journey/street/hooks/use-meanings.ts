import { useSyncExternalStore } from 'react';
import { loadMeanings } from '../logic/save';

/** Whether you want to see the Vietnamese. The street keeps that; it is looked up now and then. */
const sometimes = (tell: () => void) => {
    const timer = setInterval(tell, 300);
    return () => clearInterval(timer);
};
export const useMeanings = () =>
    useSyncExternalStore(sometimes, loadMeanings, () => true);
