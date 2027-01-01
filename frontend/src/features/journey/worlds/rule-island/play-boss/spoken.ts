/** What is said aloud at the boss. */
import type { Ask } from '../place/asks';
import { asks, calls, kind, pairs, practice, said, words } from './data/talk';

export const lines = [words, pairs, calls, practice, kind, said];
export const built: readonly Ask[] = Object.values(asks);
