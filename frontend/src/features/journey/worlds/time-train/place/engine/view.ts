/** One thing near by, from the side the camera always looks from. */
import type { Point, Shot } from '../../../../street/chapter';
import { VIEW } from '../../../../street/engine/view';

export function closeUp(
    at: Point,
    far: number,
    { pitch = 0.42, yaw = VIEW.yaw }: { pitch?: number; yaw?: number } = {},
): Shot {
    const flat = Math.cos(pitch) * far;
    return {
        still: {
            from: {
                x: at.x + Math.sin(yaw) * flat,
                y: at.y + Math.sin(pitch) * far,
                z: at.z + Math.cos(yaw) * flat,
            },
            at,
        },
    };
}
