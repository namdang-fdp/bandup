import type { Line, Who } from '../../../data/types';

const by =
    (who: Who) =>
    (en: string, vi: string): Line => ({ who, en, vi });
export const bu = by('bu');
export const lam = by('lam');
export const duy = by('duy');
export const bay = by('bay');
export const pip = by('pip');
/** The stump that listens has this voice too. */
export const tree = by('tree');
export const colonel = by('colonel');
