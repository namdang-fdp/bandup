import { expect } from 'vitest';
import type { Line } from '@/features/journey/data/types';
import type { Point, Run } from '@/features/journey/street/chapter';

export const STILL = { x: 0, z: 0, run: false, jump: false, use: false };

/** Plays a chapter without a screen: stands where you say, and presses E. */
export function player<
    E extends { type: string },
    R extends Omit<Run, 'goal'> & { walk: Run['walk']; goal: Run['goal'] },
>(start: (emit: (event: E) => void) => R) {
    const events: E[] = [];
    const run = start((event) => events.push(event));
    const said = () =>
        events.flatMap((event) =>
            event.type === 'say'
                ? (event as unknown as { lines: Line[] }).lines
                : [],
        );
    const wait = (seconds: number, keys: object = {}) => {
        for (let time = 0; time < seconds; time += 1 / 30)
            run.step({ ...STILL, ...keys }, 1 / 30);
    };
    return {
        run,
        events,
        said,
        last: () => said().at(-1)?.en,
        wait,
        use: () => run.step({ ...STILL, use: true }, 1 / 30),
        /** Stands next to something, looks at it, and says what is near. */
        stand(at: Point, dx = 0, dz = 0.9) {
            run.walk.put({ x: at.x + dx, z: at.z + dz }, Math.atan2(-dx, -dz));
            wait(0.1);
            return run.walk.near;
        },
        /** Goes round it until it is the nearest. */
        reach(kind: string, id: string, at: Point) {
            for (const far of [0.7, 0.95, 1.2])
                for (let i = 0; i < 16; i++) {
                    const a = (i / 16) * Math.PI * 2;
                    const near = this.stand(
                        at,
                        Math.sin(a) * far,
                        Math.cos(a) * far,
                    );
                    if (near?.kind === kind && near.id === id) return;
                }
            expect(run.walk.near, `${kind} ${id}`).toMatchObject({ kind, id });
        },
    };
}
