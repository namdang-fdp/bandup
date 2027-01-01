/** What is said aloud in chapter 3. */
import type { Ask } from '../place/asks';
import { asks, bao, legs, orders, said } from './data/talk';

export const lines = [bao, legs, orders, said];
export const built: readonly Ask[] = Object.values(asks);
