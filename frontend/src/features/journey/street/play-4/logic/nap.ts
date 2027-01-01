/** Mr. Tu asleep over his gate book: pages turn only while he sleeps. */
export const NAP = {
    /** How long he sleeps, at least and at most, then snorts, then looks around. */
    nap: [3, 4.2],
    stir: 0.8,
    awake: 1.7,
    /** Seconds to find the page, and for one leaf. */
    book: 4,
    page: 0.5,
    /** He needs so long to see your paws on it. */
    seen: 0.3,
} as const;
export type Nap = 'nap' | 'stir' | 'awake';

export function createNap(random: () => number) {
    let phase: Nap = 'nap';
    let left: number = NAP.nap[0];
    let part = 0;
    let seen = 0;
    let leaf = 0;
    /** He has told you off: let go of E first. */
    let spent = false;
    let reads = false;
    const sleep = () => NAP.nap[0] + random() * (NAP.nap[1] - NAP.nap[0]);
    return {
        get phase() {
            return phase;
        },
        /** How much of the book you have turned, from 0 to 1. */
        get part() {
            return part;
        },
        get awake() {
            return phase === 'awake';
        },
        get reads() {
            return reads;
        },
        /** One moment, with a paw on the book or not. */
        step(
            holds: boolean,
            dt: number,
        ): { result?: 'page' | 'caught' | 'done'; moved?: Nap } {
            let moved: Nap | undefined;
            left -= dt;
            if (left <= 0) {
                phase = ({ nap: 'stir', stir: 'awake', awake: 'nap' } as const)[
                    phase
                ];
                left =
                    phase === 'nap'
                        ? sleep()
                        : phase === 'stir'
                          ? NAP.stir
                          : NAP.awake;
                moved = phase;
            }
            if (!holds) spent = false;
            reads = holds && !spent;
            if (!reads) {
                seen = leaf = 0;
                return { moved };
            }
            if (phase === 'awake') {
                seen += dt;
                if (seen < NAP.seen) return { moved };
                [part, seen, spent, reads, left] = [0, 0, true, false, 2.4];
                return { result: 'caught', moved };
            }
            seen = 0;
            part = Math.min(1, part + dt / NAP.book);
            if (part === 1) {
                reads = false;
                return { result: 'done', moved };
            }
            leaf += dt;
            if (leaf < NAP.page) return { moved };
            leaf = 0;
            return { result: 'page', moved };
        },
    };
}
