/** What is said aloud in chapter 4. Sentences that make no sense are only to be read. */
import { said, spokenTalk, talk, turns, ways } from './talk';

export const voices = [
    said,
    Object.values(ways).map(({ line }) => line),
    turns.map(({ line }) => line),
    talk.map(({ pip }) => pip),
    spokenTalk,
];
