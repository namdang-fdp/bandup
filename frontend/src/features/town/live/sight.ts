import { CAFE } from '../maps/alley';
import type { Spot } from './crowd';

/** Whether you could see somebody there: from the café the yard is behind the window. */
export const inView = (spot: Spot, indoors: boolean) =>
    indoors
        ? spot.place === 'cafe' || spot.z > CAFE.front
        : spot.place === 'alley';
