/** How far you are in Thu's morning. This is what is saved. */
import { createStore } from '../../../../street/logic/save';
import { ASKS, type AskId, type QuestionId } from '../data/talk';

export type Game = {
    v: 1;
    stage: 'thu' | 'ask' | 'clock' | 'morning' | 'talk' | 'done';
    /** Who has told you about tomorrow. */
    asked: AskId[];
    /** Whose thing you have. */
    got: AskId[];
    /** Questions of the interview that are answered. */
    answered: QuestionId[];
    /** Minutes after eight, tomorrow. */
    clock: number;
    missed: Partial<Record<AskId | QuestionId, number>>;
    /** Places where nobody was. */
    empty: number;
    /** What whispers in the pipes has been heard. */
    ducks: number;
    time: number;
};
export const fresh = (): Game => ({
    v: 1,
    stage: 'thu',
    asked: [],
    got: [],
    answered: [],
    clock: 0,
    missed: {},
    empty: 0,
    ducks: 0,
    time: 0,
});
export const store = createStore(fresh, 'tomorrow-station/play-3');
export const restart = () => store.save(fresh());
export const nextAsk = ({ asked }: Game) =>
    ASKS.find((id) => !asked.includes(id));
