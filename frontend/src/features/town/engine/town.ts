import { createControls } from './controls';
import { createInk } from './ink';
import { createMaterials } from './materials';
import type { Place } from './walk';

/**
 * Everything with state for one visit to the page. `dispose` leaves it usable,
 * because React runs effects twice in development.
 */
export function createTown(place: Place) {
    const materials = createMaterials();
    const ink = createInk();
    return {
        materials,
        ink,
        controls: createControls(place.spawn.yaw),
        dispose() {
            materials.dispose();
            ink.dispose();
        },
    };
}

export type TownState = ReturnType<typeof createTown>;
