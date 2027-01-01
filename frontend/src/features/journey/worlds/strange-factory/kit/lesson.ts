import type { Line } from '../../../data/types';
import { sentence } from '../../../street/logic/sentence';
import { questionOf, say, type Ask } from './ask';

/** Where Bu stands, and somebody of the factory. */
export const BESIDE = { x: 0.33, y: 0.93, size: 0.33 };
export const FACING = { x: 0.63, y: 0.96, size: 0.66 };

/** What Bu has put together in a chapter: the lesson opens with one of these. */
export const builtLines = (asks: readonly Ask[]): Line[] =>
    asks.map((ask) =>
        say('bu', sentence(questionOf(ask), ask.answer), ask.meaning),
    );
