import { Vector3, type Camera } from 'three';
import type { Look } from './controls';
import { ease, type PlayerState } from './player';
import { clearDistance, type Place } from './walk';

const EYES = 1.05;
/** How far to the side a wall matters, as a share of the zoom. */
const SHOULDER = 0.3;
/** The most zoom that counts for that in a room. */
const INDOORS = 5.4;
const RAYS = 9;
/** Room to keep between the camera and what is behind it. */
const SPARE = 0.25;

/**
 * The way to where there is most room behind you.
 * Right at a wall, turning away from it by one degree would leave nowhere for the camera to be.
 */
function aside(place: Place, eyes: Vector3, back: Vector3, zoom: number) {
    const right = new Vector3(back.z, 0, -back.x).normalize();
    // A room is too small to look past you from far away: you would leave the picture.
    const reach = Math.min(zoom, place.room ? INDOORS : Infinity) * SHOULDER;
    const most = clearDistance(place, eyes, right, reach);
    const least = -clearDistance(place, eyes, right.clone().negate(), reach);
    let [sum, total] = [0, 0];
    for (let i = 0.5; i < RAYS; i++) {
        const far = least + ((most - least) * i) / RAYS;
        const from = eyes.clone().addScaledVector(right, far);
        const room = clearDistance(place, from, back, zoom);
        sum += far * room * room;
        total += room * room;
    }
    return right.multiplyScalar(sum / (total || 1));
}

/** The camera that follows the player. */
export function createView() {
    const at = new Vector3();
    let distance = 0;
    let last: Place | undefined;
    return {
        /** Places the camera and returns how far it is from the player. */
        follow(
            camera: Camera,
            { x, y, z, air }: PlayerState,
            { yaw, pitch, zoom }: Look,
            elapsed: number,
            place: Place,
        ) {
            const back = new Vector3(
                Math.sin(yaw) * Math.cos(pitch),
                Math.sin(pitch),
                Math.cos(yaw) * Math.cos(pitch),
            );
            const eyes = new Vector3(x, y + EYES + air * 0.4, z);
            eyes.add(aside(place, eyes, back, zoom));
            const arrived = place !== last;
            last = place;
            at.lerp(eyes, arrived ? 1 : ease(9, elapsed));
            const room = Math.max(
                0.1,
                clearDistance(place, at, back, zoom + SPARE) - SPARE,
            );
            // Quick to come closer, so walls never cut the view; slow to pull back.
            distance =
                arrived || room < distance
                    ? room
                    : distance + (room - distance) * ease(4, elapsed);
            camera.position.copy(at).addScaledVector(back, distance);
            camera.position.y = Math.max(0.22, camera.position.y);
            camera.lookAt(at);
            return distance;
        },
    };
}
