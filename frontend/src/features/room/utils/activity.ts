import type { Activity } from '../api/rooms';

/** What a page is for. Longer paths first. */
const pages: [RegExp, Activity][] = [
    [/^\/(review|decks|ideas)/, 'VOCABULARY'],
    [/^\/(listening|dictation)/, 'LISTENING'],
    [/^\/attempts\/[^/]+$/, 'MOCK_TEST'],
];

export const guessActivity = (path: string, resting: boolean): Activity =>
    resting
        ? 'RESTING'
        : (pages.find(([page]) => page.test(path))?.[1] ?? 'STUDYING');

/** Somebody taking a test hears and sees nothing from the room. */
export const isTest = (path: string) => /^\/attempts\/[^/]+$/.test(path);
