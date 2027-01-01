import type { Spot } from './spot';

/**
 * Whether somebody sees a spot: it is within `near`, or not further to the side than `wide`, the
 * cosine of half of what they see. `face` is the way they look.
 */
export function inSight(
    who: Spot & { face: number },
    spot: Spot,
    { near, wide }: { near: number; wide: number },
): boolean {
    const [dx, dz] = [spot.x - who.x, spot.z - who.z];
    const far = Math.hypot(dx, dz);
    if (far < near) return true;
    return (dx * Math.sin(who.face) + dz * Math.cos(who.face)) / far > wide;
}
