import { Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Exercise } from '@/features/journey/data/lesson';
import { tomorrowStation } from '@/features/journey/worlds/tomorrow-station';

vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

/** Every answer that is right, written down apart from the data. */
const RIGHT: Record<string, string[]> = {
    't1-1': ['are going to fall'],
    't1-2': ["'ll carry"],
    't1-3': ['leaves'],
    't1-4': ['They have already arranged it.'],
    't1-5': ['What are you doing tomorrow?'],
    't1-6a': ["We're having lunch with Ms. Ngan on Friday."],
    't1-6b': ["Look at the sky. It's going to rain."],
    't1-6c': ["The phone's ringing. I'll get it."],
    't1-7': ['will call'],
};

function answers(exercise: Exercise): string[] {
    switch (exercise.type) {
        case 'choice':
            return [exercise.options[exercise.answer]];
        case 'match':
            return exercise.answers;
        case 'gap':
            return exercise.accept;
        case 'tiles':
            return [exercise.answer, ...(exercise.also ?? [])].map((all) =>
                all.join(' '),
            );
        default:
            return [];
    }
}

const lessons = Object.entries(tomorrowStation.lessons);

it('has a list of right answers for every exercise, and no other', async () => {
    const ids: string[] = [];
    for (const [, load] of lessons)
        ids.push(...(await load!()).lesson.exercises.map(({ id }) => id));
    expect(ids.sort()).toEqual(Object.keys(RIGHT).sort());
});

describe.each(lessons)('lesson %s', (n, load) => {
    it('takes what is right', async () => {
        const { lesson } = await load!();
        expect(lesson.after).toBe(`play-${n}`);
        for (const exercise of lesson.exercises)
            expect(answers(exercise), exercise.id).toEqual(RIGHT[exercise.id]);
    });
    it('says why, in Vietnamese, and offers no option twice', async () => {
        const { lesson } = await load!();
        expect(lesson.words).toHaveLength(8);
        expect(lesson.rule.text.length).toBeLessThan(3);
        for (const exercise of lesson.exercises) {
            expect(exercise.why).toMatch(/[à-ỹ]/);
            const options =
                exercise.type === 'choice' || exercise.type === 'match'
                    ? exercise.options
                    : exercise.type === 'gap'
                      ? exercise.chips
                      : [];
            expect(new Set(options).size).toBe(options.length);
        }
    });
});
