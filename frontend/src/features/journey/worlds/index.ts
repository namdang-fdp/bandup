/** Every world with a map, in the order of the roadmap. */
import { buHill } from './bu-hill';
import { detectiveTown } from './detective-town';
import { giantMarket } from './giant-market';
import { ifForest } from './if-forest';
import { ruleIsland } from './rule-island';
import { strangeFactory } from './strange-factory';
import { timeTrain } from './time-train';
import { tomorrowStation } from './tomorrow-station';
import type { World } from './world';

export const WORLDS: readonly World[] = [
    buHill,
    timeTrain,
    giantMarket,
    ruleIsland,
    detectiveTown,
    ifForest,
    strangeFactory,
    tomorrowStation,
];
export const worldOf = (id: string) => WORLDS.find((world) => world.id === id);
