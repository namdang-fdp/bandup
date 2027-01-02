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
    // What Bu teaches Kiki, in all three right ways. The pieces have no comma.
    ...[
        said.again.en,
        'Could you please say that again?',
        'Please could you say that again?',
    ].map((en) => ({ who: 'bu' as const, en, vi: said.again.vi })),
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
/** Only the question about the fish: the sentence of round 4 is among the lines. */
export const built = asks.filter(({ id }) => id === 'feed');
