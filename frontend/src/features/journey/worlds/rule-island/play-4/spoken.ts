/** What is said aloud in chapter 4. */
import type { Ask } from '../place/asks';
import { asks, calls, said, tapes } from './data/talk';

export const lines = [calls, tapes, said];
export const built: readonly Ask[] = Object.values(asks);
