/** The line of six machines: what is right, and where a bottle goes wrong. */
import { createStore } from '../../../street/logic/save';
import type { Sample, StationId } from '../kit/stations';

export type HalfId = 'east' | 'west';
export type Step = 'plan' | 'push' | 'papers' | 'lever' | 'done';
export type State = {
    v: 1;
    step: Step;
    halves: HalfId[];
    order: StationId[];
    /** Bolt has asked once why a machine has been moved. */
    asked: boolean;
    papers: number;
    /** How often he carried you out. */
    outs: number;
    missed: Record<string, number>;
    time: number;
};
export const START: readonly StationId[] = [
    'paint',
    'lid',
    'shape',
    'wrap',
    'cool',
    'test',
];
export const RIGHT: readonly StationId[] = [
    'shape',
    'cool',
    'paint',
    'test',
    'lid',
    'wrap',
];
export const fresh = (): State => ({
    v: 1,
    step: 'plan',
    halves: [],
    order: [...START],
    asked: false,
    papers: 0,
    outs: 0,
    missed: {},
    time: 0,
});
export const store = createStore(fresh, 'strange-factory/play-2');

/** The machine goes to another place, and those in between move up. */
export function moved(
    order: readonly StationId[],
    id: StationId,
    to: number,
): StationId[] {
    const rest = order.filter((each) => each !== id);
    rest.splice(Math.max(0, Math.min(order.length - 1, to)), 0, id);
    return rest;
}

export type FaultId = 'lump' | 'bubbles' | 'washed' | 'splash' | 'paper';
/** The first thing that goes wrong, and at which machine. Nothing when the order is right. */
export function faultOf(
    order: readonly StationId[],
): { at: number; id: FaultId } | undefined {
    if (order[0] !== 'shape') return { at: order.length - 1, id: 'lump' };
    for (const [at, station] of order.entries()) {
        const done = (...ids: StationId[]) =>
            ids.every((id) => order.indexOf(id) < at);
        if (station === 'paint' && !done('cool')) return { at, id: 'bubbles' };
        if (station === 'test' && !done('cool', 'paint'))
            return { at, id: 'washed' };
        if (station === 'lid' && !done('test')) return { at, id: 'splash' };
        if (station === 'wrap' && at < order.length - 1)
            return { at, id: 'paper' };
    }
}

const AFTER: Record<StationId, Sample> = {
    shape: 'raw',
    cool: 'cooled',
    paint: 'painted',
    test: 'painted',
    lid: 'lidded',
    wrap: 'box',
};
const BROKEN: Record<FaultId, Sample> = {
    lump: 'lump',
    bubbles: 'bubbles',
    washed: 'washed',
    splash: 'painted',
    paper: 'paper',
};
/** What you see when it has passed so many machines. */
export function sampleAt(order: readonly StationId[], passed: number): Sample {
    const fault = faultOf(order);
    if (fault?.id === 'lump') return 'lump';
    if (fault && passed > fault.at) return BROKEN[fault.id];
    return passed ? AFTER[order[passed - 1]] : 'lump';
}
