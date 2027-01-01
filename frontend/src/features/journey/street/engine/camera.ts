import { Vector3, type PerspectiveCamera } from 'three';
import { ease } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import type { Run, StreetMap } from '../chapter';
import type { Spot } from '../logic/spot';
import type { Scene } from './state';
import { VIEW } from './view';

/** While Bu talks to somebody: low and near, so you see both faces. */
const CLOSE = { pitch: 0.46, zoom: 5.6 };
/** Seconds to look, and to fly up. Quicker when you want to walk already. */
const LOOK = 2.4;
const FLY = 2.2;
const smooth = (k: number) => k * k * (3 - 2 * k);

/** Seconds it takes back from a view to Bu. */
const BACK = 0.8;

/** Follows Bu from a fixed side, unless the chapter wants to show something else. */
export function createCamera(calm: boolean, intro: StreetMap['intro']) {
    const at = new Vector3();
    const from = new Vector3();
    let zoom = 0;
    let shake = 0;
    let pitch = VIEW.pitch;
    /** How close the talk is, from 0 to 1. */
    let talk = 0;
    let flight = 0;
    let quick = 1;
    const middle = new Vector3();
    const to = new Vector3();
    /** Whom it was near to last. */
    let partner: Spot | undefined;
    /** Seconds until it is back from a view. */
    let back = 0;
    const left = new Vector3();
    return {
        shake() {
            if (!calm) shake = 0.35;
        },
        hurry() {
            flight = Math.max(flight, LOOK);
            quick = 2.5;
        },
        /** Returns true when the camera is where you play. */
        follow(
            camera: PerspectiveCamera,
            run: Run,
            wanted: number,
            scene: Scene,
            dt: number,
        ): boolean {
            const { you } = run.walk;
            const { zoom: times = 1, talk: who, still } = run.shot ?? {};
            const first = zoom === 0;
            if (still) {
                const k = first || calm ? 1 : ease(2.2, dt);
                at.lerp(to.copy(still.at), k);
                from.lerp(to.copy(still.from), k);
                camera.position.copy(from);
                camera.lookAt(at);
                back = calm ? 0 : BACK;
                left.copy(from);
                return true;
            }
            zoom += (wanted * times - zoom) * (first ? 1 : ease(3, dt));
            // Shows more of where you are going.
            const ahead = Math.min(1, you.speed / 4) * 1.7;
            to.set(
                you.x + Math.sin(you.face) * ahead * 0.6,
                you.y + 0.55,
                you.z + Math.cos(you.face) * ahead,
            );
            at.lerp(to, first ? 1 : ease(5, dt));
            partner = who ?? partner;
            talk += (Number(!!who) - talk) * (calm ? 1 : ease(3.4, dt));
            pitch = VIEW.pitch + (CLOSE.pitch - VIEW.pitch) * talk;
            const other = partner ?? you;
            const apart = Math.hypot(you.x - other.x, you.z - other.z);
            middle.set((you.x + other.x) / 2, 0.42, (you.z + other.z) / 2);
            const near = zoom + (CLOSE.zoom + apart * 0.55 - zoom) * talk;
            const aim = middle.lerp(at, 1 - talk);
            const flat = Math.cos(pitch) * near;
            from.set(
                aim.x + Math.sin(VIEW.yaw) * flat,
                aim.y + Math.sin(pitch) * near,
                aim.z + Math.cos(VIEW.yaw) * flat,
            );
            if (scene === 'intro' && intro) {
                flight += dt * quick;
                const k = calm
                    ? 1
                    : smooth(Math.min(1, Math.max(0, (flight - LOOK) / FLY)));
                camera.position.lerpVectors(to.copy(intro.from), from, k);
                // A little higher on the way, over the awnings.
                camera.position.y += Math.sin(k * Math.PI) * 1.2;
                camera.lookAt(middle.lerpVectors(to.copy(intro.at), aim, k));
                return k === 1;
            }
            back = Math.max(0, back - dt);
            camera.position.lerpVectors(from, left, smooth(back / BACK));
            camera.lookAt(aim);
            shake = Math.max(0, shake - dt);
            camera.position.x += Math.sin(shake * 70) * shake * 0.25;
            return true;
        },
    };
}

/** Whether something solid stands between two points. */
export function blocks(
    [x0, x1, z0, z1, top, bottom = 0]: Box,
    a: Vector3,
    b: Vector3,
) {
    let [enter, leave] = [0, 1];
    for (const [p, q, low, high] of [
        [a.x, b.x, x0, x1],
        [a.y, b.y, bottom, top],
        [a.z, b.z, z0, z1],
    ]) {
        const by = q - p || 1e-9;
        const [u, v] = [(low - p) / by, (high - p) / by];
        enter = Math.max(enter, Math.min(u, v));
        leave = Math.min(leave, Math.max(u, v));
    }
    return enter < leave;
}
