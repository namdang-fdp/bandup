/** The people of every world but Detective Town. An id belongs to one world only. */
import { cast as buHill } from './bu-hill/cast';
import { cast as giantMarket } from './giant-market/cast';
import { cast as ruleIsland } from './rule-island/cast';
import { cast as timeTrain } from './time-train/cast';

export type Somebody = {
    name: string;
    /** The Amazon Polly neural voice, chosen by the coordinator. Without it nobody reads the line aloud. */
    voice?: string;
    /** The folder of the portraits. */
    world: string;
};

export const casts = [buHill, timeTrain, giantMarket, ruleIsland] as const;
export const worldCast = {
    ...buHill,
    ...timeTrain,
    ...giantMarket,
    ...ruleIsland,
};
export type WorldWho = keyof typeof worldCast;
