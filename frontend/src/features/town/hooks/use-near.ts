import { useEffect, useState } from 'react';
import { HEARD } from '../engine/earshot';
import type { Crowd, Spot } from '../live/crowd';

/** Milliseconds between two looks around. */
const LOOK = 1_000;

/** Who is close enough to talk to, for a page that does not draw where they are. */
export function useNear(crowd: Crowd, seat: () => Spot | undefined) {
    const [near, setNear] = useState<readonly string[]>([]);
    useEffect(() => {
        const look = () => {
            const me = seat();
            const next = crowd.ids().filter((id) => {
                const at = crowd.spot(id);
                return (
                    !!me &&
                    at?.place === me.place &&
                    Math.hypot(at.x - me.x, at.z - me.z) <= HEARD
                );
            });
            setNear((before) =>
                before.join() === next.join() ? before : next,
            );
        };
        const clock = setInterval(look, LOOK);
        return () => clearInterval(clock);
    }, [crowd, seat]);
    return near;
}
