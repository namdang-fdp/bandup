/** What is said aloud in chapter 1. */
import { film } from './data/film';
import { asks, rules, said } from './data/talk';

export const lines = [film, rules, said];
export const built = Object.values(asks);
