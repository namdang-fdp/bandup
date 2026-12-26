import type { Health } from './connection';

/** 0 is fine, 1 means only small pictures, 2 means none. Voices always stay. */
export type Weakness = 0 | 1 | 2;

const worstLoss = 0.08;
const leastKbps = 250;
const badFor = 10_000;
const goodFor = 30_000;
const longestGood = 240_000;

/**
 * Decides how much a weak network has to carry. It gives up pictures quickly and takes them back
 * slowly, and slower each time that turned out to be too early.
 */
export class NetworkWatch {
    private weakness: Weakness = 0;
    private patience = goodFor;
    /** Since when it has been better or worse than now. */
    private since: number | null = null;
    private wasBad = false;

    /** Returns the weakness after this look. */
    look({ loss, kbps }: Health, now: number): Weakness {
        const bad = loss > worstLoss || (kbps !== null && kbps < leastKbps);
        if (bad !== this.wasBad || this.since === null) {
            this.wasBad = bad;
            this.since = now;
            return this.weakness;
        }
        const time = now - this.since;
        if (bad && time >= badFor && this.weakness < 2) {
            this.weakness++;
            this.patience = Math.min(longestGood, this.patience * 2);
            this.since = now;
        } else if (!bad && time >= this.patience && this.weakness > 0) {
            this.weakness--;
            this.since = now;
        }
        return this.weakness;
    }
}
