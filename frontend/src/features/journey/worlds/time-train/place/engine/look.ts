/** What the train looks like right now. Every chapter tells it in its own way. */
import type { Run } from '../../../../street/chapter';
import type { Spot } from '../../../../street/logic/spot';

export type TrainLook = {
    /** Minutes after five. */
    minutes: number;
    /** How fast the land goes by: 1, nothing, or backwards. */
    speed: number;
    dark: boolean;
    /** The great clock has its hands. */
    hands: boolean;
    /** What they show, when that is not the time. */
    shows?: number;
    /** Its glass stands open. */
    open?: boolean;
    suitcase?: 'aisle' | 'rack';
    /** Next to An. */
    window?: 'open' | 'shut';
    sea?: boolean;
    bread?: 'whole' | 'cut';
    box?: 'shut' | 'tipped' | 'gone';
    /** Out of its box. */
    pebble?: Spot & { face: number; y?: number };
    /** Where there is soup on the floor, and how far it has run to the west. */
    soup?: number;
    /** On the floor at table two. */
    screw?: boolean;
    locker?: boolean;
    /** How much of the sand is up again, from 0 to 1, and how far the glass has turned. */
    sand?: number;
    turned?: number;
    /** The hourglass has grown, from 0 to 1: then it touches the ceiling. */
    grown?: number;
    /** The red handle is down. */
    brake?: boolean;
    /** Whose pot stands on the stove. */
    pot?: boolean;
};
export type TrainRun = Run & { readonly train: TrainLook };
