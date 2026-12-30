import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import {
    newStory,
    RECIPES,
    tell,
    type Step,
} from '@/features/town/engine/story';

/*
 * What the game calls a step, a drink and a doubt is what the API of Tom takes, in capitals.
 * Without this, one side could get a new one that the other refuses.
 */
const spec = JSON.parse(
    readFileSync(
        new URL('../../../../../backend/openapi.json', import.meta.url),
        'utf8',
    ),
);
const allowed = (schema: string, field: string) =>
    (spec.components.schemas[schema].properties[field].enum as unknown[])
        .filter((name) => name !== null)
        .sort();
const inCapitals = (names: Iterable<string>) =>
    [...new Set(names)]
        .map((name) => name.replace(/[A-Z]/g, '_$&').toUpperCase())
        .sort();

const steps: Record<Step, true> = {
    arrive: true,
    ask: true,
    waver: true,
    order: true,
    wait: true,
    taste: true,
    leave: true,
    gone: true,
};
const stories = Array.from({ length: 200 }, (_, seed) => newStory(seed));

it('takes a line in every step where Tom listens', () => {
    const listens = (Object.keys(steps) as Step[]).filter((step) => {
        const story = { ...stories[0], step };
        return tell(story, { type: 'said', answered: false }) !== story;
    });
    expect(allowed('TomTurnRequest', 'step')).toEqual(inCapitals(listens));
});

it('knows every drink of the menu', () => {
    const drinks = inCapitals(Object.keys(RECIPES));
    expect(allowed('TomTurnRequest', 'drink')).toEqual(drinks);
    expect(allowed('TomTurnResponse', 'suggested')).toEqual(drinks);
});

it('knows every doubt', () => {
    expect(allowed('TomTurnRequest', 'doubt')).toEqual(
        inCapitals(stories.flatMap((story) => story.doubts)),
    );
});
