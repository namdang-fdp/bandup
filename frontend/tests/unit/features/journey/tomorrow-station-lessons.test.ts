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
    't2-1': ['so'],
    't2-2': ['Despite'],
    't2-3': ['Although'],
    't2-4': ['in order to'],
    't2-5a': ['the owner is getting married.'],
    't2-5b': ['help students before the exam.'],
    't2-5c': ['nobody will have to wait long.'],
    't2-6': [
        'although it was late they kept working',
        'they kept working although it was late',
    ],
    't2-7': ['we went'],
    't3-1': ['will be talking'],
    't3-2': ['She will be in the middle of it.'],
    't3-3': ['where will you be at nine?'],
    't3-4': ['It will leave in a moment.'],
    't3-5': ['sitting'],
    't3-6': ["He'll be cleaning the studio."],
    't3-7': ['be working'],
    't4-1': ["I'd like to be a nurse because I enjoy helping people."],
    't4-2': ["My friend's bag is green."],
    't4-3': [
        "This summer I have two plans. First, I'm going to take a cooking course. After that, I'll look for a job in a café. I hope both of them will work!",
    ],
    't4-4': ['However'],
    't4-5a': ['I think there will be more trees and fewer cars.'],
    't4-5b': ["I'd like to live in a new place and learn another language."],
    't4-5c': ["I'm visiting my cousin on Saturday."],
    't4-6': ["I'm going to visit my grandmother because it's her birthday."],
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
