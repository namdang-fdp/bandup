/** What is remembered of chapter 4. */
import { createStore } from '../../../../street/logic/save';
import {
    SCENES,
    type AskId,
    type CatScene,
    type DoorId,
    type RoadId,
    type ForkId,
} from '../data/talk';

export const STAGES = [
    'sau',
    'minh',
    'linh',
    'top',
    'chase',
    'why',
    'know',
    'end',
    'done',
] as const;
export type Stage = (typeof STAGES)[number];
/** What comes on the road, one after the other. */
export const ROUTE = [
    'R1',
    'R2',
    'F1',
    'R3',
    'R4',
    'F2',
    'R5',
    'R6',
    'F3',
] as const satisfies readonly (RoadId | ForkId)[];
export type Saved = {
    v: 1;
    stage: Stage;
    /** What the cat does behind the window. Another one in every new game. */
    cat: CatScene;
    /** How far along the route. */
    way: number;
    missed: Partial<Record<DoorId | AskId | RoadId | ForkId, number>>;
    time: number;
};
export const fresh = (random: () => number = Math.random): Saved => ({
    v: 1,
    stage: 'sau',
    cat: SCENES[Math.floor(random() * SCENES.length)],
    way: 0,
    missed: {},
    time: 0,
});
export const store = createStore(() => fresh(), 'bu-hill/play-4');
export const isNew = ({ stage, time }: Saved) => stage === 'sau' && !time;
export const past = (game: Saved, stage: Stage) =>
    STAGES.indexOf(game.stage) > STAGES.indexOf(stage);
export const isDoor = (stage: Stage): stage is DoorId =>
    stage === 'sau' || stage === 'minh' || stage === 'linh';
/** Seconds to answer at a door before the false Bu does. */
export const WAIT = 15;
