import { useSearchParams } from 'next/navigation';
import type { Direction } from '../api/decks';

/** `?direction=vi-en`. Anything else means English first. */
export const useDirection = (): Direction =>
    useSearchParams().get('direction') === 'vi-en' ? 'VI_EN' : 'EN_VI';

export const directionQuery = (direction: Direction) =>
    direction === 'VI_EN' ? '?direction=vi-en' : '';
