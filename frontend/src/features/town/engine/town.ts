import { createInk } from './ink';
import { createMaterials } from './materials';

/**
 * Everything with state for one visit to the page. `dispose` leaves it usable,
 * because React runs effects twice in development.
 */
export function createTown() {
    const materials = createMaterials();
    const ink = createInk();
    return {
        materials,
        ink,
        dispose() {
            materials.dispose();
            ink.dispose();
        },
    };
}

export type TownState = ReturnType<typeof createTown>;
