/** The rules of the power cut, without anything to see. */
import type { Suspect } from '../../../data/types';
import { HELP_AFTER, judge } from '../../logic/sentence';
import { greetings, places, type Seeks } from '../data/night';

export type Step = Seeks | 'radio' | 'end';
export type Night = {
    step: Step;
    /** Wrong doors, and wrong booths. */
    knocks: Record<Seeks, number>;
    /** Wrong tries, by question. */
    missed: Partial<Record<Seeks, number>>;
    /** Whose sentence is pinned in the notebook, and which one of theirs. */
    pinned: Partial<Record<Suspect, number>>;
};
export const nightfall = (): Night => ({
    step: 'hoa',
    knocks: { hoa: 0, tu: 0 },
    missed: {},
    pinned: {},
});

/** So many wrong doors make them call the way once more. */
export const CALL_AGAIN = 2;

/** You knock somewhere. `again` is true when somebody has to help you. */
export function knockAt(
    night: Night,
    id: string,
): { night: Night; right: boolean; again: boolean } {
    const place = places.find((each) => each.id === id);
    const { step } = night;
    if (!place || place.for !== step)
        return { night, right: false, again: false };
    if (place.right) return { night, right: true, again: false };
    const knocks = { ...night.knocks, [step]: night.knocks[step] + 1 };
    return {
        night: { ...night, knocks },
        right: false,
        again: knocks[step] % CALL_AGAIN === 0,
    };
}

/** You say whom you look for. */
export function greet(night: Night, id: Seeks, pieces: readonly string[]) {
    const { right, reply } = judge(greetings[id], pieces);
    if (!right || night.step !== id) {
        const missed = (night.missed[id] ?? 0) + Number(!right);
        return {
            night: { ...night, missed: { ...night.missed, [id]: missed } },
            right,
            reply,
            help: missed >= HELP_AFTER,
        };
    }
    const step: Step = id === 'hoa' ? 'tu' : 'radio';
    return { night: { ...night, step }, right, reply, help: false };
}

/** A sentence goes into the notebook. The third one is the end. */
export function pin(night: Night, who: Suspect, sentence: number): Night {
    if (night.step !== 'radio') return night;
    const pinned = { ...night.pinned, [who]: sentence };
    return {
        ...night,
        pinned,
        step: Object.keys(pinned).length === 3 ? 'end' : 'radio',
    };
}
