import { createControls } from './controls';
import { createInk } from './ink';
import { createMaterials } from './materials';
import { createPlayer } from './player';
import { createSound } from './sound';
import type { Place } from './walk';

/**
 * Everything with state for one visit to the page. `dispose` leaves it usable,
 * because React runs effects twice in development.
 */
export function createTown(place: Place) {
    const materials = createMaterials();
    const ink = createInk();
    const sound = createSound();
    return {
        materials,
        ink,
        sound,
        controls: createControls(place.spawn.yaw),
        player: createPlayer(place),
        dispose() {
            sound.stop();
            materials.dispose();
            ink.dispose();
        },
    };
}

export type TownState = ReturnType<typeof createTown>;
