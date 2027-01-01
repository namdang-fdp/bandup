/** What is said aloud in chapter 2. */
import type { Ask } from '../place/asks';
import { asks, complaints, said, ways } from './data/talk';

export const lines = [complaints, ways, said];
export const built: readonly Ask[] = Object.values(asks);
