import type { Point } from './neighbours';

/** Things you hear from where they are. */
export type Source = 'radio' | 'well' | 'cat';
/** `volume` from 0 to 1, `pan` from -1, all on the left, to 1. */
export type Heard = { volume: number; pan: number };

export const SILENT: Heard = { volume: 0, pan: 0 };
/** Metres. */
export const REACH: Record<Source, number> = { radio: 12, well: 8, cat: 4 };

/** How `at` sounds to `you`, looking towards `yaw`. */
export function hear(at: Point, reach: number, you: Point, yaw: number): Heard {
    const [x, z] = [at.x - you.x, at.z - you.z];
    const far = Math.hypot(x, z);
    const right = x * Math.cos(yaw) - z * Math.sin(yaw);
    return {
        volume: Math.max(0, 1 - far / reach) ** 2,
        // Close by it is all around you, or it would jump sides as you pass.
        pan: (right / Math.max(far, 1.5)) * 0.8,
    };
}
