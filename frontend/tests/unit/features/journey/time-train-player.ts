/** Plays a chapter of the train with keys only, like a person. What it knows it reads from the run. */
import type { Line } from '@/features/journey/data/types';
import type { AnyEvent, Run } from '@/features/journey/street/chapter';
import type { Spot } from '@/features/journey/street/logic/spot';

const DT = 1 / 30;
export const IDLE = {
    x: 0,
    z: 0,
    run: false,
    jump: false,
    use: false,
    hold: false,
};
type Talks = Run & { talks?: (on: boolean) => void };

export function playerOf<R extends Talks>(
    start: (emit: (event: AnyEvent) => void) => R,
) {
    const events: AnyEvent[] = [];
    const lines: Line[] = [];
    let quiet = 0;
    let run: R;
    const begin = () => {
        run = undefined as unknown as R;
        // Some speak before they are there.
        const early: AnyEvent[] = [];
        const hear = (event: AnyEvent) => {
            events.push(event);
            if (event.type === 'say') {
                const said = (event as { lines: readonly Line[] }).lines;
                lines.push(...said);
                quiet = said.length * 1.5;
                if (run) run.talks?.(true);
                else early.push(event);
            }
            if (event.type === 'mission' && run) run.save();
        };
        run = start(hear);
        if (early.length) run.talks?.(true);
        return run;
    };
    begin();
    const player = {
        events,
        lines,
        get run() {
            return run;
        },
        /** One picture. */
        tick(keys: Partial<typeof IDLE> = {}) {
            if (quiet > 0) {
                quiet -= DT;
                if (quiet <= 0) run.talks?.(false);
            }
            run.step({ ...IDLE, ...keys }, DT);
        },
        wait(seconds: number, keys: Partial<typeof IDLE> = {}) {
            for (let t = 0; t < seconds; t += DT) player.tick(keys);
        },
        /** True as soon as it is so. */
        until(is: () => unknown, most = 60, keys = {}) {
            for (let t = 0; t < most; t += DT) {
                if (is()) return true;
                player.tick(keys);
            }
            return !!is();
        },
        /** Down the aisle: the doors are in the middle. */
        go(to: Spot) {
            const { you } = run.walk;
            if (Math.abs(to.x - you.x) > 1) {
                player.straight({ x: you.x, z: 0 });
                player.straight({ x: to.x, z: 0 });
            }
            return player.straight(to);
        },
        straight(to: Spot, near = 0.25, most = 30) {
            const { you } = run.walk;
            return player.walk(() => {
                const [x, z] = [to.x - you.x, to.z - you.z];
                if (Math.hypot(x, z) < near) return;
                return {
                    x: Math.abs(x) > 0.08 ? Math.sign(x) : 0,
                    z: Math.abs(z) > 0.08 ? Math.sign(z) : 0,
                    run: Math.hypot(x, z) > 1.5,
                };
            }, most);
        },
        walk(keys: () => Partial<typeof IDLE> | undefined, most = 30) {
            for (let t = 0; t < most; t += DT) {
                const next = keys();
                if (!next) return true;
                player.tick(next);
            }
            return false;
        },
        /** E at what is near. */
        press() {
            player.tick({ use: true });
        },
        said: (en: string) => lines.some((line) => line.en === en),
        count: (type: string) =>
            events.filter((event) => event.type === type).length,
        /** The page is loaded again. */
        reload() {
            run.save();
            quiet = 0;
            return begin();
        },
    };
    return player;
}
