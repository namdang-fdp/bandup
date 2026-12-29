/** The AI features the screens have words for. Spring may name others: they are left out. */
const shown = [
    'AI_WRITING_GRADING',
    'AI_SPEAKING_LIVE',
    'AI_SPEAKING_TRIAL',
    'SPEAKING_FAST_PASS',
    'AI_TEST_IMPORT',
] as const;

export const shownFeatures = <T extends { feature: string }>(all: T[]) =>
    shown.flatMap((code) =>
        all
            .filter(({ feature }) => feature === code)
            .map((entry) => ({ ...entry, feature: code })),
    );
