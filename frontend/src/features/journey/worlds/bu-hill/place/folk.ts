/** The people of the hill while they stand, sit, walk and do something with their hands. */
import type { Box } from '@/features/town/engine/walk';
import type { Point, Run, Shot } from '../../../street/chapter';
import { person, type Person } from '../../../street/engine/person';
import { angle, away, type Spot } from '../../../street/logic/spot';

export type FolkId = 'sau' | 'minh' | 'linh' | 'binh';
export type Act =
    | 'stand'
    | 'guitar'
    | 'stir'
    | 'ears'
    /** Something in both hands. */
    | 'carry'
    /** Arms up, holding a cover over the road. */
    | 'cover'
    | 'point'
    /** Something held up high, for everybody to see. */
    | 'hold'
    | 'dance'
    | 'shake';
export type Folk = Person & {
    act: Act;
    /** How high the seat is, or nothing. */
    seat?: number;
    away?: boolean;
};
export const folk = (
    at: Spot & { face: number },
    y: number,
    act: Act = 'stand',
    seat?: number,
): Folk => ({
    ...person(at),
    y,
    act,
    seat,
});
/** So you cannot walk through them. */
export const bodyOf = ({ x, z }: Spot, r = 0.16): Box => [
    x - r,
    x + r,
    z - r,
    z + r,
    1.5,
];

/** A chapter that has people of the hill in it. `Folks` draws them. */
export type WithFolk = Run & { folks: Partial<Record<FolkId, Folk>> };

/** Low and near, over the shoulder: you from behind, the other one from the front. From the south, where no wall is. */
export function between(
    you: Point,
    other: Point,
    far = 1,
): NonNullable<Shot['still']> {
    const at = {
        x: (you.x + other.x) / 2,
        y: Math.max(you.y, other.y) + 0.35,
        z: (you.z + other.z) / 2,
    };
    const zoom = (5.4 + away(you, other) * 0.5) * far;
    const pitch = 0.42;
    const back = angle(other, you);
    const [a, b] = [back + 0.95, back - 0.95];
    const south = Math.cos(a) > Math.cos(b) ? a : b;
    // With both of them side by side there is no wall behind the camera either
    const yaw = Math.max(
        -1.1,
        Math.min(1.1, Math.atan2(Math.sin(south), Math.cos(south))),
    );
    return {
        at,
        from: {
            x: at.x + Math.sin(yaw) * Math.cos(pitch) * zoom,
            y: at.y + Math.sin(pitch) * zoom,
            z: at.z + Math.cos(yaw) * Math.cos(pitch) * zoom,
        },
    };
}
export const faceTo = (a: { face: number } & Spot, b: Spot) => {
    a.face = angle(a, b);
};
