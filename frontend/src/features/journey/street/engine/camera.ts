import { Vector3, type PerspectiveCamera } from 'three';
import { ease } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import { inShop } from '../play-2/data/map';
import type { Run } from '../play-2/engine/run';
import type { Scene } from './state';

export const VIEW = {
    yaw: 0.22,
    pitch: 0.76,
    zoom: 11,
    near: 8.5,
    far: 14,
};

/** While Bu and Nam talk: low and near, so you see both faces. */
const CLOSE = { pitch: 0.46, zoom: 5.6 };
/** Behind Bu's back, with the lights of the theatre at the end of the street. */
const BEHIND = {
    from: new Vector3(-3.1, 1.15, -0.55),
    at: new Vector3(14, 1.9, -0.75),
};
/** Seconds to look, and to fly up. Quicker when you want to walk already. */
const LOOK = 2.4;
const FLY = 2.2;
const smooth = (k: number) => k * k * (3 - 2 * k);

/** Follows Bu from a fixed side. At the end it looks down the street instead. */
export function createCamera(calm: boolean) {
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
            theatre = false,
        ): boolean {
            const { you } = run;
            const first = zoom === 0;
            if (scene === 'end') {
                const k = first || calm ? 1 : ease(2.2, dt);
                at.lerp(
                    theatre
                        ? new Vector3(60, 5.4, -0.4)
                        : new Vector3(38, 2.3, -0.7),
                    k,
                );
                from.lerp(
                    theatre
                        ? new Vector3(27.6, 1.7, 0.7)
                        : new Vector3(25.6, 2.1, 1.1),
                    k,
                );
                camera.position.copy(from);
                camera.lookAt(at);
                return true;
            }
            const close = inShop(you)
                ? 0.8
                : run.mission.segment === 'chase'
                  ? 1.12
                  : 1;
            zoom += (wanted * close - zoom) * (first ? 1 : ease(3, dt));
            // Shows more of where you are going.
            const ahead = Math.min(1, you.speed / 4) * 1.7;
            const to = new Vector3(
                you.x + Math.sin(you.face) * ahead * 0.6,
                you.y + 0.55,
                you.z + Math.cos(you.face) * ahead,
            );
            at.lerp(to, first ? 1 : ease(5, dt));
            talk += (Number(run.close) - talk) * (calm ? 1 : ease(3.4, dt));
            pitch = VIEW.pitch + (CLOSE.pitch - VIEW.pitch) * talk;
            const { nam } = run;
            const apart = Math.hypot(you.x - nam.x, you.z - nam.z);
            middle.set((you.x + nam.x) / 2, 0.42, (you.z + nam.z) / 2);
            const near = zoom + (CLOSE.zoom + apart * 0.55 - zoom) * talk;
            const aim = middle.lerp(at, 1 - talk);
            const flat = Math.cos(pitch) * near;
            from.set(
                aim.x + Math.sin(VIEW.yaw) * flat,
                aim.y + Math.sin(pitch) * near,
                aim.z + Math.cos(VIEW.yaw) * flat,
            );
            if (scene === 'intro') {
                flight += dt * quick;
                const k = calm
                    ? 1
                    : smooth(Math.min(1, Math.max(0, (flight - LOOK) / FLY)));
                camera.position.lerpVectors(BEHIND.from, from, k);
                // A little higher on the way, over the awnings.
                camera.position.y += Math.sin(k * Math.PI) * 1.2;
                camera.lookAt(middle.lerpVectors(BEHIND.at, aim, k));
                return k === 1;
            }
            camera.position.copy(from);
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
