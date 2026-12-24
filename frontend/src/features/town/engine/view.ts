import { Frustum, Matrix4, Sphere, Vector3, type Camera } from 'three';
import type { Look } from './controls';
import { ease, type PlayerState } from './player';
import { clearDistance, LENS, type Box, type Place } from './walk';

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

/** Metres. Further away the cat is a few pixels high. */
const SHARP = 15;
/** Half a cat, tail included. */
const SIZE = 0.5;

/**
 * Whether you could be looking at a cat with its middle here. In doubt it says yes:
 * a wrong no would make the cat vanish before your eyes.
 */
export function inSight(camera: Camera, place: Place, at: Vector3) {
    // The camera has moved in this very frame.
    camera.updateMatrixWorld();
    const picture = new Frustum().setFromProjectionMatrix(
        new Matrix4().multiplyMatrices(
            camera.projectionMatrix,
            camera.matrixWorldInverse,
        ),
    );
    if (!picture.intersectsSphere(new Sphere(at, SIZE))) return false;
    // From the café you see it through the window.
    if (place.room) return true;
    const way = at.clone().sub(camera.position);
    if (way.length() > SHARP) return false;

    // Houses are drawn thinner than what stops the camera, and you see below awnings.
    const boxes = place.boxes
        .filter(([, , , , , bottom]) => !bottom)
        .map(([x0, x1, z0, z1, top]): Box => [
            x0 + 2 * LENS,
            x1 - 2 * LENS,
            z0 + 2 * LENS,
            z1 - 2 * LENS,
            top,
        ]);
    const side = new Vector3(-way.z, 0, way.x).setLength(SIZE);
    const up = new Vector3(0, SIZE, 0);
    // Its middle, both ends, and its back, which you see over a wall.
    return [new Vector3(), side, side.clone().negate(), up].some((part) => {
        const to = way.clone().add(part);
        const far = to.length();
        const clear = clearDistance(
            { ...place, boxes },
            camera.position,
            to.normalize(),
            far,
        );
        return clear > far - SIZE;
    });
}
