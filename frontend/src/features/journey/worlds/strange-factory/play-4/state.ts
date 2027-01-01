import { createStore } from '../../../street/logic/save';

export type Step = 'trail' | 'chase' | 'talk' | 'done';
export type State = {
    v: 1;
    step: Step;
    forks: number;
    calls: number;
    talks: number;
    missed: Record<string, number>;
    time: number;
};
export const fresh = (): State => ({
    v: 1,
    step: 'trail',
    forks: 0,
    calls: 0,
    talks: 0,
    missed: {},
    time: 0,
});
export const store = createStore(fresh, 'strange-factory/play-4');
