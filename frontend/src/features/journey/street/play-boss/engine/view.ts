/** Two who talk, seen from low and near, wherever their floor is. */
import type { Shot } from '../../chapter';
import { VIEW } from '../../engine/view';
import { away, type Spot } from '../../logic/spot';

const CLOSE = { pitch: 0.42, near: 5.4 };

export function between(a: Spot, b: Spot, floor: number): Shot {
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    const far = CLOSE.near + away(a, b) * 0.6;
    const flat = Math.cos(CLOSE.pitch) * far;
    // A little lower than the faces: the sentence lies below them.
    const at = { x, y: floor + 0.55, z };
    return {
        still: {
            from: {
                x: x + Math.sin(VIEW.yaw) * flat,
                y: at.y + Math.sin(CLOSE.pitch) * far,
                z: z + Math.cos(VIEW.yaw) * flat,
            },
            at,
        },
    };
}
