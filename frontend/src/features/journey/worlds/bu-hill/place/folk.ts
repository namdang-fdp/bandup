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

/** Low and near, with two side by side in the picture, wherever on the hill they stand. `yaw` is the side it looks from. */
export function between(
    you: Point,
    other: Point,
    far = 1,
    yaw = 0.75,
): NonNullable<Shot['still']> {
    const at = {
        x: (you.x + other.x) / 2,
        y: Math.max(you.y, other.y) + 0.35,
        z: (you.z + other.z) / 2,
    };
    const zoom = (5.4 + away(you, other) * 0.5) * far;
    const pitch = 0.42;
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
