/** What a lesson is made of, and short ways to write its exercises. */
import type { PlaceId } from '../logic/places';
import type { Line, Scene, Task, Text } from './types';

/** A question, and in a few words why another answer does not fit. */
export type Exercise = Task & {
    why: string;
    /** What to read before answering. */
    read?: { ask: string; from: Text[] };
    /** What to listen to before answering. It is written down after the right answer. */
    hear?: Line;
};

export type Lesson = {
    id: PlaceId;
    /** The chapter it follows. */
    after: PlaceId;
    scene: Scene;
    /** Sentences of that chapter. The first one is used when you have not built any. */
    lines: Line[];
    rule: {
        /** In Vietnamese, two sentences at most. */
        text: string[];
        pair: [Text, Text];
    };
    exercises: Exercise[];
    words: Text[];
};

export const t = (en: string, vi: string): Text => ({ en, vi });
export const bu = (en: string, vi: string): Line => ({ who: 'bu', en, vi });

export const choice = (
    id: string,
    prompt: Text,
    options: string[],
    answer: number,
    why: string,
): Exercise => ({ id, type: 'choice', prompt, options, answer, why });
export const gap = (
    id: string,
    prompt: Text,
    accept: string[],
    chips: string[],
    why: string,
    quote?: string,
): Exercise => ({ id, type: 'gap', prompt, accept, chips, why, quote });
export const match = (
    id: string,
    start: string,
    vi: string,
    options: string[],
    answers: string[],
    why: string,
): Exercise => ({
    id,
    type: 'match',
    ask: t(vi, vi),
    start,
    options,
    answers,
    why,
});
export const tiles = (
    id: string,
    prompt: Text,
    answer: string[],
    why: string,
    more?: { extra?: string[]; also?: string[][] },
): Exercise => ({ id, type: 'tiles', prompt, answer, why, ...more });
