/** The pictures of Bu's door that the chapter takes of its own street: at 8:05, and now. */
import { PerspectiveCamera, Vector3 } from 'three';
import { evidence, PHOTO } from '../data/map';
import type { PhotoId } from '../data/talk';
import type { View } from '../logic/finder';
import type { Spot } from '../../logic/spot';

const FOV = 42;
/** Radians you must see from left to right, so that the parcel and the theatre are both in it. */
const WIDE = 1;
/** In degrees, top to bottom. Wider in a tall window. */
export const fovOf = (aspect: number) =>
    Math.max(FOV, (2 * Math.atan(Math.tan(WIDE / 2) / aspect) * 180) / Math.PI);
/** Where the lens is and what it looks at. */
export function lens({ x, z, yaw, h }: Spot & View) {
    const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
    return {
        from: new Vector3(x + dx * 0.1, h, z + dz * 0.1),
        at: new Vector3(x + dx * 10, h + 0.9, z + dz * 10),
    };
}

export type Photo = {
    url: string;
    /** Width by height. */
    aspect: number;
    /** Where the evidence is, as parts of the picture. */
    spots: Record<PhotoId, { x: number; y: number }>;
};
export type PhotoKind = 'then' | 'now';

export function photoCamera(aspect: number) {
    const camera = new PerspectiveCamera(fovOf(aspect), aspect, 0.5, 110);
    const { from, at } = lens(PHOTO);
    camera.position.copy(from);
    camera.lookAt(at);
    camera.updateMatrixWorld();
    return camera;
}

export function spotsIn(camera: PerspectiveCamera): Photo['spots'] {
    const spot = ({ x, y, z }: { x: number; y: number; z: number }) => {
        const p = new Vector3(x, y, z).project(camera);
        return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
    };
    return {
        parcel: spot(evidence.parcel),
        ground: spot(evidence.ground),
        theatre: spot(evidence.theatre),
    };
}

/** Kept for one visit, outside of React: the 3D scene makes them and the phone shows them. */
export function createPhotos() {
    let photos: Partial<Record<PhotoKind, Photo>> = {};
    const listeners = new Set<() => void>();
    return {
        get: () => photos,
        set(kind: PhotoKind, photo: Photo) {
            photos = { ...photos, [kind]: photo };
            listeners.forEach((tell) => tell());
        },
        subscribe(tell: () => void) {
            listeners.add(tell);
            return () => void listeners.delete(tell);
        },
    };
}
const made = new WeakMap<object, ReturnType<typeof createPhotos>>();
/** The pictures of this run. */
export function photosOf(run: object) {
    const old = made.get(run);
    if (old) return old;
    const photos = createPhotos();
    made.set(run, photos);
    return photos;
}
