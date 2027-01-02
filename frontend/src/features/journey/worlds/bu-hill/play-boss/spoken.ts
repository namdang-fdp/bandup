import {
    asks,
    book,
    frees,
    roofs,
    said,
    surpriseOf,
    surprises,
    tricks,
} from './data/talk';

/** What is said aloud in the boss. Wrong answers and wrong sentences are only read. */
export const lines = [
    ...Object.values(said),
    ...surprises.map(({ question }) => question),
    ...surprises.map(({ id, answer }) => ({
        who: 'bu' as const,
        ...surpriseOf(id).replies.find((each) => each.id === answer)!.text,
    })),
    ...book,
    ...tricks.flatMap(({ questions, stumbles }) => [
        stumbles,
        ...questions.map(({ text }) => ({ who: 'bu' as const, ...text })),
    ]),
    ...roofs.map(({ call }) => call),
    ...frees.flatMap(({ text, reply }) => [
        { who: 'bu' as const, ...text },
        reply,
    ]),
];
/** The commas are missing in the pieces, so the sentence of round 4 is a line of its own. */
export const built = asks.filter(({ id }) => id === 'feed');
