export const gestures = ['WAVE', 'CLAP', 'LAUGH', 'HEART'] as const;
export type Gesture = (typeof gestures)[number];

/** What everybody sees over the head while the body does it. */
export const faces: Record<Gesture, string> = {
    WAVE: '👋',
    CLAP: '👏',
    LAUGH: '😂',
    HEART: '❤️',
};

/** Milliseconds one lasts. */
export const GESTURE = 2_500;

/** Turns of the arms around x and z, and how far the body jumps. */
export type Pose = {
    left: readonly [number, number];
    right: readonly [number, number];
    hop: number;
};

/** What the body does some milliseconds into a gesture. Holding still is enough for `calm`. */
export function poseOf(gesture: Gesture, ms: number, calm = false): Pose {
    const s = calm ? 0 : ms / 1_000;
    switch (gesture) {
        case 'WAVE':
            return {
                left: [0, -0.16],
                right: [0, 2.6 + Math.sin(s * 11) * 0.35],
                hop: 0,
            };
        case 'CLAP': {
            const apart = Math.abs(Math.sin(s * 9)) * 0.35;
            return {
                left: [-1.35, 0.4 - apart],
                right: [-1.35, apart - 0.4],
                hop: 0,
            };
        }
        case 'LAUGH':
            return {
                left: [-0.75, 0.45],
                right: [-0.75, -0.45],
                hop: Math.abs(Math.sin(s * 10)) * 0.05,
            };
        // Over the head, where the hands meet.
        case 'HEART':
            return { left: [-0.3, -3.45], right: [-0.3, 3.45], hop: 0 };
    }
}
