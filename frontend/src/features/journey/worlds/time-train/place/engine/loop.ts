/** The time on the train: it runs, jumps on, and runs back with everything in it. */
import type { Spot } from '../../../../street/logic/spot';
import { BACK, MINUTE } from '../logic/time';

type Jump = { from: number; to: number; took: number; seconds: number };
type Steps = (Spot & { face: number })[];

export function createLoop(start: number) {
    let minutes = start;
    let jump: Jump | undefined;
    let trail: Steps = [];
    let wait = 0;
    /** Seconds it has run back, and where you were. */
    let back: { t: number; from: number; to: number; way: Steps } | undefined;
    return {
        get minutes() {
            return minutes;
        },
        get back() {
            return back ? Math.min(1, back.t / BACK) : undefined;
        },
        get jumps() {
            return !!jump;
        },
        set(to: number) {
            minutes = to;
            jump = undefined;
        },
        /** The hands fly on. */
        on(to: number, seconds: number) {
            jump = { from: minutes, to, took: 0, seconds };
        },
        /** Everything goes back to this minute, and you with it. */
        rewind(to: number) {
            back = { t: 0, from: minutes, to, way: trail };
            jump = undefined;
            trail = [];
        },
        /** Remembers the way you came. */
        mark({ x, z, face }: Spot & { face: number }, dt: number) {
            wait -= dt;
            if (wait > 0) return;
            wait = 0.12;
            trail.push({ x, z, face });
            if (trail.length > 900) trail.shift();
        },
        /**
         * `pace` is how fast it runs, and `most` the minute it waits at. While it runs back it tells
         * where you are on your way back, and `over` is true once at the end.
         */
        step(
            dt: number,
            pace = 1,
            most = Infinity,
        ): { at?: Steps[number]; over?: boolean } {
            if (back) {
                back.t += dt;
                const k = Math.min(1, back.t / BACK);
                minutes = back.from + (back.to - back.from) * k;
                const { way } = back;
                const at =
                    way[Math.max(0, Math.round((way.length - 1) * (1 - k)))];
                if (k < 1) return { at };
                back = undefined;
                return { at, over: true };
            }
            if (jump) {
                jump.took += dt;
                const k = Math.min(1, jump.took / jump.seconds);
                minutes = jump.from + (jump.to - jump.from) * k;
                if (k === 1) jump = undefined;
            } else if (minutes < most)
                minutes = Math.min(most, minutes + (dt * pace) / MINUTE);
            return {};
        },
    };
}
export type Loop = ReturnType<typeof createLoop>;
