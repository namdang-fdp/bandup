import { createControls } from './controls';
import { createInk } from './ink';
import { createMaterials } from './materials';
import { arrive, createPlayer } from './player';
import { createQuality } from './quality';
import { createSound } from './sound';
import type { Place, PlaceName } from './walk';

/**
 * Everything with state for one visit to the page. `dispose` leaves it usable,
 * because React runs effects twice in development.
 */
export function createTown(
    places: Record<PlaceName, Place>,
    /** The system asks for less motion. */
    calm = false,
) {
    let place = places.alley;
    const materials = createMaterials();
    const ink = createInk();
    const sound = createSound();
    const controls = createControls(place.spawn.yaw);
    const player = createPlayer(place);
    return {
        calm,
        materials,
        ink,
        sound,
        controls,
        player,
        quality: createQuality(),
        /** Where the player is now. */
        get place() {
            return place;
        },
        /** Goes through a door. */
        enter(to: PlaceName) {
            place = places[to];
            arrive(player, place);
            controls.look.yaw = (place.arrive ?? place.spawn).yaw;
        },
        dispose() {
            sound.stop();
            materials.dispose();
            ink.dispose();
        },
    };
}

export type TownState = ReturnType<typeof createTown>;
