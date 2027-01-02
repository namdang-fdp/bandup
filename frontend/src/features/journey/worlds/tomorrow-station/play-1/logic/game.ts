/** How far you are in the square. This is what is saved. */
import { createStore } from '../../../../street/logic/save';
import { HELPS, NEWS, SHOWN, type HelpId, type NewsId } from '../data/talk';

export type Game = {
    v: 1;
    stage: 'help' | 'news' | 'end' | 'done';
    helped: HelpId[];
    /** The flour stands on its shelf. */
    stored: boolean;
    /** Khang has told who he is. */
    met: boolean;
    /** News you have acted on, and seen that it works. */
    solved: NewsId[];
    /** You have listened to the one that comes now. */
    heard: boolean;
    /** What you have done about it, until the clock shows whether it was right. */
    set?: string | number;
    /** What the clock at the bus stop shows. */
    board: number;
    /** Seconds to the bell of noon. */
    left: number;
    bells: number;
    /** Wrong tries at each. */
    missed: Partial<Record<HelpId | NewsId, number>>;
    time: number;
};
/** Seconds: three minutes, and two more each time the bell was first. */
export const TIME = { first: 180, more: 120 };

export const fresh = (): Game => ({
    v: 1,
    stage: 'help',
    helped: [],
    stored: false,
    met: false,
    solved: [],
    heard: false,
    board: SHOWN,
    left: TIME.first,
    bells: 0,
    missed: {},
    time: 0,
});
export const store = createStore(fresh, 'tomorrow-station/play-1');
export const restart = () => store.save(fresh());

export const nextHelp = ({ helped }: Game) =>
    HELPS.find((id) => !helped.includes(id));
export const nextNews = ({ solved }: Game) =>
    NEWS.find((id) => !solved.includes(id));
/** The first news takes as long as you like. */
export const counts = ({ stage, solved }: Game) =>
    stage === 'news' && solved.length > 0 && solved.length < NEWS.length;
