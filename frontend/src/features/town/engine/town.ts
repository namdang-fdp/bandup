import { toSpot } from '../live/crowd';
import { createControls } from './controls';
import { createInk } from './ink';
import { createMaterials } from './materials';
import { arrive, createPlayer } from './player';
import { createQuality } from './quality';
import { createSound } from './sound';
import { createVisit } from './visit';
import type { Place, PlaceName } from './walk';

/**
 * Everything with state for one visit to the page. `dispose` leaves it usable,
 * because React runs effects twice in development.
 */
export function createTown(
    places: Record<PlaceName, Place>,
    /** The system asks for less motion. */
    calm = false,
    /** Decides what the first guest is like. */
    seed = Math.floor(Math.random() * 1e6),
) {
    let place = places.alley;
    const { bar } = places.cafe;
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
        visit: bar && createVisit(bar, seed, calm),
        /** Where the player is now. */
        get place() {
            return place;
        },
        /** What the others see of you. */
        spot: () => toSpot(place === places.cafe ? 'cafe' : 'alley', player),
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
