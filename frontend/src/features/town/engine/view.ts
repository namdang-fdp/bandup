import { Vector3, type Camera } from 'three';
import type { Look } from './controls';
import { ease, type PlayerState } from './player';
import { clearDistance, type Place } from './walk';

const EYES = 1.05;

/** The camera that follows the player. */
export function createView({ x, y, z }: PlayerState, zoom: number) {
    const at = new Vector3(x, y + EYES, z);
    let distance = zoom;
    return {
        /** Places the camera and returns how far it is from the player. */
        follow(
            camera: Camera,
            { x, y, z, air }: PlayerState,
            { yaw, pitch, zoom }: Look,
            elapsed: number,
            place: Place,
        ) {
            at.lerp(new Vector3(x, y + EYES + air * 0.4, z), ease(9, elapsed));
            const back = new Vector3(
                Math.sin(yaw) * Math.cos(pitch),
                Math.sin(pitch),
                Math.cos(yaw) * Math.cos(pitch),
            );
            const room = clearDistance(place, at, back, zoom);
            // Quick to come closer, so walls never cut the view; slow to pull back.
            distance =
                room < distance
                    ? room
                    : distance + (room - distance) * ease(4, elapsed);
            camera.position.copy(at).addScaledVector(back, distance);
            camera.position.y = Math.max(0.22, camera.position.y);
            camera.lookAt(at);
            return distance;
        },
    };
}
