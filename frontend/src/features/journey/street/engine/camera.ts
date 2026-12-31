import { Vector3, type PerspectiveCamera } from 'three';
import { ease } from '@/features/town/engine/player';
import type { Box } from '@/features/town/engine/walk';
import { inShop } from '../data/map';
import type { Run } from './run';

export const VIEW = {
    yaw: 0.22,
    pitch: 0.86,
    zoom: 11,
    near: 8.5,
    far: 14,
};

/** Follows Bu from a fixed side. At the end it looks down the street instead. */
export function createCamera(calm: boolean) {
    const at = new Vector3();
    const from = new Vector3();
    let zoom = 0;
    let shake = 0;
    return {
        shake() {
            if (!calm) shake = 0.35;
        },
        follow(
            camera: PerspectiveCamera,
            run: Run,
            wanted: number,
            scene: 'play' | 'end',
            dt: number,
        ) {
            const { you } = run;
            const first = zoom === 0;
            if (scene === 'end') {
                const k = first || calm ? 1 : ease(2.2, dt);
                at.lerp(new Vector3(38, 2.3, -0.7), k);
                from.lerp(new Vector3(25.6, 2.1, 1.1), k);
                camera.position.copy(from);
                camera.lookAt(at);
                return;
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
            const flat = Math.cos(VIEW.pitch) * zoom;
            from.set(
                at.x + Math.sin(VIEW.yaw) * flat,
                at.y + Math.sin(VIEW.pitch) * zoom,
                at.z + Math.cos(VIEW.yaw) * flat,
            );
            camera.position.copy(from);
            camera.lookAt(at);
            shake = Math.max(0, shake - dt);
            camera.position.x += Math.sin(shake * 70) * shake * 0.25;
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
