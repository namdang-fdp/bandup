// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { GameContext } from '@/features/journey/components/game';
import { TaskView } from '@/features/journey/components/tasks';
import type { Exercise } from '@/features/journey/data/lesson';
import { createJourneySound } from '@/features/journey/engine/sound';
import { buHill } from '@/features/journey/worlds/bu-hill';
import { setup } from '../../render';

/** What is right, written down apart from the data. */
const RIGHT: Record<string, string[]> = {
    'h1-1': ['plays'],
    'h1-2': ['is walking'],
    'h1-3': ['Luôn vậy'],
    'h1-4': ['Lúc này'],
    'h1-5': ['Luôn vậy'],
    'h1-6': ['Lúc này'],
    'h1-7': ['is feeding'],
    'h1-8': ["doesn't understand"],
    'h1-9': ['Are you wearing my helmet?'],
    'h1-10': ["She usually eats at home, but today she's eating with us."],
    'h2-1': ['him'],
    'h2-2': ['hers'],
    'h2-3': ['to'],
    'h2-4': ['Show us your fish.'],
    'h2-5': ['for'],
    'h2-6': ['Linh has them.'],
    'h2-7': ["Don't give it to the cat!"],
    'h3-1': ['through'],
    'h3-2': ['at'],
    'h3-3': ['on'],
    'h3-4': ['Around the two ladders'],
    'h3-5': ['The lunch box is next to the list.'],
    'h3-6': ['between'],
    'h3-7': ['Linh drops a stone into the bin.'],
    'h4-1': ['does'],
    'h4-2': ["No, it isn't."],
    'h4-3': ['How often do you feed your fish?'],
    'h4-4': ['Minh does.'],
    'h4-5': ['At noon.'],
    'h4-6': ["He's sleeping."],
    'h4-7': ['Minh never cooks.'],
    'h4-8': ['is usually'],
    'h4-9': ['I usually have breakfast with my friends.'],
};

const sound = createJourneySound();
const screen = setup();
const lessons = await Promise.all(
    Object.values(buHill.lessons).map(async (load) => (await load!()).lesson),
);
const exercises = lessons.flatMap((lesson) => lesson.exercises);
let mounted = 0;

async function answer(task: Exercise, given: string): Promise<boolean> {
    const heard = vi.fn();
    await screen.render(
        <GameContext value={{ sound, calm: true }}>
            <TaskView
                key={mounted++}
                task={task}
                onAnswer={heard}
                done={false}
            />
        </GameContext>,
    );
    const press = (selector: string, text?: string) =>
        act(async () =>
            [...document.querySelectorAll<HTMLButtonElement>(selector)]
                .find((b) => !b.disabled && (!text || b.textContent === text))!
                .click(),
        );
    if (task.type === 'gap') {
        // By its chip: nothing has to be typed
        await press('form button', given);
        await press('[data-play=check]');
    } else if (task.type === 'tiles') {
        let left = given;
        while (left) {
            const next = [
                ...document.querySelectorAll<HTMLButtonElement>(
                    '[data-play=tile]:not(:disabled)',
                ),
            ]
                .map((b) => b.textContent!)
                .filter((each) => left.startsWith(each))
                .sort((a, b) => b.length - a.length)[0];
            left = left.slice(next.length).trim();
            await press('[data-play=tile]', next);
        }
    } else await press('[data-play=option]', given);
    expect(heard, `${task.id}: ${given}`).toHaveBeenCalledOnce();
    return heard.mock.calls[0][0];
}
function offered(task: Exercise): string[] {
    if (task.type === 'choice' || task.type === 'match') return task.options;
    if (task.type === 'gap') return task.chips;
    if (task.type === 'tiles') return [task.answer.toReversed().join(' ')];
    return [];
}

describe("the lessons of Bu's Hill", () => {
    it.each(exercises.map((each) => [each.id, each] as const))(
        '%s takes the right answer and no other',
        async (id, task) => {
            for (const right of RIGHT[id])
                expect(await answer(task, right), right).toBe(true);
            for (const wrong of offered(task).filter(
                (each) => !RIGHT[id].includes(each),
            ))
                expect(await answer(task, wrong), wrong).toBe(false);
            expect(task.why).not.toBe('');
        },
    );

    it('have a short rule, words and a picture', () => {
        for (const { rule, words, scene, lines, after, id } of lessons) {
            expect(rule.text.length).toBeLessThanOrEqual(2);
            expect(words).toHaveLength(8);
            expect(lines.length).toBeGreaterThan(0);
            expect(after.replace('play', 'lesson')).toBe(id);
            expect(existsSync(`public/journey/${scene.background}.webp`)).toBe(
                true,
            );
        }
        expect(Object.keys(RIGHT).toSorted()).toEqual(
            exercises.map(({ id }) => id).toSorted(),
        );
    });
});
