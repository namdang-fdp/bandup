/** The bridge goes up as soon as somebody steps on it: only who runs comes over. */
import { BRIDGE } from '../../place/spots';

export type Bridge = {
    phase: 'down' | 'up' | 'falls';
    /** 0 is flat, 1 is as steep as it gets. */
    lift: number;
};
export const ANGLE = 0.5;
/** Seconds until you cannot stand on it any more, and until it is flat again. */
export const RISE = 1.95;
const FALL = 1.5;
export const flat = (): Bridge => ({ phase: 'down', lift: 0 });

/** How high it is at `x`. */
export const heightAt = ({ lift }: Bridge, x: number) =>
    x > BRIDGE[0] && x < BRIDGE[1]
        ? Math.tan(lift * ANGLE) * (x - BRIDGE[0])
        : 0;

/** `on` is whether somebody stands on it. `slides` while it is too steep. */
export function move(
    { phase, lift }: Bridge,
    on: boolean,
    dt: number,
): { bridge: Bridge; starts: boolean; slides: boolean } {
    if (phase === 'down')
        return on
            ? { bridge: { phase: 'up', lift }, starts: true, slides: false }
            : { bridge: { phase, lift }, starts: false, slides: false };
    if (phase === 'up') {
        const next = Math.min(1, lift + dt / RISE);
        const steep = next === 1;
        return {
            bridge: { phase: steep && !on ? 'falls' : 'up', lift: next },
            starts: false,
            slides: steep && on,
        };
    }
    const next = Math.max(0, lift - dt / FALL);
    return {
        bridge: { phase: next ? 'falls' : 'down', lift: next },
        starts: false,
        slides: on && next > 0.3,
    };
}
