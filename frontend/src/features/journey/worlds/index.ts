/** Every world with a map, in the order of the roadmap. */
import { buHill } from './bu-hill';
import { detectiveTown } from './detective-town';
import { giantMarket } from './giant-market';
import { ruleIsland } from './rule-island';
import { timeTrain } from './time-train';
import type { World } from './world';

export const WORLDS: readonly World[] = [
    buHill,
    timeTrain,
    giantMarket,
    ruleIsland,
    detectiveTown,
];
export const worldOf = (id: string) => WORLDS.find((world) => world.id === id);
