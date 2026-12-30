import { Vector3, type Camera } from 'three';
import type { TownState } from '../engine/town';
import { alley } from '../maps/alley';
import { cafe } from '../maps/cafe';
import type { Crowd, Spot } from './crowd';
import { inView } from './sight';

/** Metres: from here on a sign says only the name, and then nothing. */
export const NAME_ONLY = 12;
export const UNSEEN = 25;
/** Metres from the ground to just over the hair. */
const TOP = 1.36;
const SITTING = 0.12;

/** Key of what you say yourself; the others go by user id. */
export const ME = 'me';

/** The board over the well, and from how near it can be read. */
export const BOARD = 'board';
const READABLE = 15;
/** Pixels: under the buttons at the top. */
const MARGIN = 76;
const WELL: Spot = {
    place: 'alley',
    x: -14.3,
    z: -46.2,
    face: 0,
    pace: 0,
    air: 0.4,
    seat: false,
};

/** The signs over people's heads, by user id. They are HTML, so they are moved and not drawn. */
export type Pins = Map<string, HTMLElement>;

const point = new Vector3();

/** Puts every sign where its person is on the screen. */
export function placePins(
    pins: Pins,
    crowd: Crowd,
    town: TownState,
    camera: Camera,
    size: { width: number; height: number },
) {
    // The camera has moved since it was last drawn.
    camera.updateMatrixWorld();
    const { x, z } = town.player;
    for (const [id, pin] of pins) {
        const spot =
            id === BOARD ? WELL : id === ME ? town.spot() : crowd.spot(id);
        const far =
            spot && inView(spot, !!town.place.room)
                ? Math.hypot(spot.x - x, spot.z - z)
                : Infinity;
        let shown = far <= (id === BOARD ? READABLE : UNSEEN);
        if (spot && shown) {
            const ground = (spot.place === 'cafe' ? cafe : alley).groundAt(
                spot.x,
                spot.z,
            );
            const top = TOP + spot.air - (spot.seat ? SITTING : 0);
            point.set(spot.x, ground + top, spot.z).project(camera);
            // Beyond 1 is behind you.
            shown = Math.abs(point.z) <= 1;
        }
        pin.style.visibility = shown ? 'visible' : 'hidden';
        if (!shown) continue;
        const left = Math.round(((point.x + 1) / 2) * size.width);
        const over = Math.round(((1 - point.y) / 2) * size.height);
        // The board is high: next to the well it would hang above the screen.
        const top =
            id === BOARD ? Math.max(over, pin.offsetHeight + MARGIN) : over;
        pin.style.transform = `translate(${left}px, ${top}px) translate(-50%, -100%)`;
        pin.style.zIndex = `${Math.round((UNSEEN - far) * 10)}`;
        pin.toggleAttribute('data-far', far > NAME_ONLY);
    }
}
