import { answers, legs, noises, said } from './data/talk';

/** What is said aloud in chapter 3. The paper on the door is only read. */
export const lines = [
    ...Object.values(said),
    ...legs.map(({ whisper }) => whisper),
    ...answers.flatMap(({ text, reply }) => [
        { who: 'bu' as const, ...text },
        ...(reply ? [reply] : []),
    ]),
];
export const built = noises;
