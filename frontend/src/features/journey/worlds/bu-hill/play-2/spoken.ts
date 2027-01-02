import { answers, said, turns } from './data/talk';

/** What is said aloud in chapter 2. Bu says the answers to Linh. */
export const lines = [
    ...Object.values(said),
    ...answers.flatMap(({ text, reply }) => [
        { who: 'bu' as const, ...text },
        ...(reply ? [reply] : []),
    ]),
];
export const built = turns;
