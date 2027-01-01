/** What is remembered of chapter 1, and how the rain climbs. No drawing, no time of its own. */
import { createStore } from '../../../../street/logic/save';
import type { ThingId } from '../../place/models';
import { items, looks, type AskId, type LookId } from '../data/talk';

export type Cover = 'wet' | 'covered';
export type Saved = {
    v: 1;
    looked: LookId[];
    asked: AskId[];
    /** In Bu's paws. */
    carry?: ThingId;
    /** Brought to the right one, who has said where it goes. */
    told: ThingId[];
    placed: ThingId[];
    cover: Partial<Record<ThingId, Cover>>;
    missed: Partial<Record<AskId, number>>;
    /** Where the rain is, as an `x` of the hill. Nothing before it starts. */
    rain?: number;
    /** Everything is home; Linh has called; the fish are found. */
    end: 'no' | 'call' | 'fish' | 'done';
    time: number;
};
export const fresh = (): Saved => ({
    v: 1,
    looked: [],
    asked: [],
    told: [],
    placed: [],
    cover: {},
    missed: {},
    end: 'no',
    time: 0,
});
export const store = createStore(fresh, 'bu-hill/play-1');

/** From the yard to the top in six minutes. */
export const RAIN = {
    from: -33,
    to: 33,
    speed: 66 / 360,
    hold: 20,
    gentle: -16,
};
/** Without a limit it only rains in the yard. */
export const climb = (at: number, dt: number, held: boolean, timed: boolean) =>
    held
        ? at
        : Math.max(
              at,
              Math.min(timed ? RAIN.to : RAIN.gentle, at + RAIN.speed * dt),
          );

export const isNew = ({ looked, time }: Saved) => !looked.length && !time;
export const hasLooked = ({ looked }: Saved) => looked.length === looks.length;
export const needsAsk = (id: ThingId): id is AskId => id !== 'lamp';
/** Nobody uses it any more: you may take it. */
export const isFree = (game: Saved, id: ThingId) =>
    !game.placed.includes(id) &&
    game.carry !== id &&
    (needsAsk(id) ? game.asked.includes(id) : hasLooked(game));
export const isHome = ({ placed }: Saved) => placed.length === items.length;
