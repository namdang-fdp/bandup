// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { GameContext } from '@/features/journey/components/game';
import { TaskView } from '@/features/journey/components/tasks';
import { portrait } from '@/features/journey/data/cast';
import type { Exercise } from '@/features/journey/data/lesson';
import { createJourneySound } from '@/features/journey/engine/sound';
import { strangeFactory } from '@/features/journey/worlds/strange-factory';
import { setup, write } from '../../render';

/** Every answer that is right, written down apart from the data. */
const RIGHT: Record<string, string[]> = {
    'f1-1': ['were painted'],
    'f1-2': ['are made'],
    'f1-3': ['the box'],
    'f1-4': ['The box is packed by the robot.'],
    'f1-5': ['was cleaned'],
    'f1-6a': ['cloth.'],
    'f1-6b': ['reading in bed.'],
    'f1-6c': ['an old man in Huế.'],
    'f1-7': ['were packed'],
    'f2-1': ['be cooled'],
    'f2-2': ["hasn't been repaired"],
    'f2-3': ['painting'],
    'f2-4': ['Every bottle has to be tested with hot water.'],
    'f2-5': ['be washed'],
    'f2-6': [
        'First, the bottle is shaped and cooled. After that, it is painted and tested. When the test has been passed, a lid is added. Finally, it is packed in a box.',
    ],
    'f2-7': ['has been moved'],
    'f3-1': ['have it cut'],
    'f3-2': ['somebody else'],
    'f3-3': ['Vinh changed the roll.'],
    'f3-4': [
        'we had the roof repaired last month',
        'last month we had the roof repaired',
    ],
    'f3-5': ['painted'],
    'f3-6a': ["I'll have it repaired."],
    'f3-6b': ["I'll have it cut."],
    'f3-6c': ["I'll have them printed."],
    'f3-7': ['washed'],
    'f4-1': ['The door has been locked.'],
    'f4-2': ['is being closed'],
    'f4-3': ['be collected'],
    'f4-4a': ['fix'],
    'f4-4b': ['find out'],
    'f4-4c': ['build'],
    'f4-5a': ['the same idea'],
    'f4-5b': ['a different idea'],
    'f4-5c': ['the same idea'],
    'f4-5d': ['a different idea'],
    'f4-6': ["The lid mustn't be opened while the water is hot."],
};

const sound = createJourneySound();
const screen = setup();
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
    const press = (button?: Element | null) =>
        act(async () => (button as HTMLElement).click());
    if (task.type === 'gap') {
        await write(document.querySelector('input')!, given);
        await press(document.querySelector('[data-play=check]'));
    } else if (task.type === 'tiles') {
        let left = given;
        while (left) {
            const tile = [
                ...document.querySelectorAll<HTMLButtonElement>(
                    '[data-play=tile]:not(:disabled)',
                ),
            ].find((each) => left.startsWith(each.textContent!))!;
            left = left.slice(tile.textContent!.length).trim();
            await press(tile);
        }
    } else
        await press(
            [...document.querySelectorAll('[data-play=option]')].find(
                ({ textContent }) => textContent === given,
            ),
        );
    return heard.mock.calls[0][0];
}
/** What is offered but may not be right. */
function offered(task: Exercise): string[] {
    if (task.type === 'choice' || task.type === 'match') return task.options;
    if (task.type === 'gap') return task.chips;
    if (task.type === 'tiles') return [task.answer.toReversed().join(' ')];
    return [];
}

const lessons = await Promise.all(
    Object.values(strangeFactory.lessons).map(
        async (load) => (await load!()).lesson,
    ),
);
const exercises = lessons.flatMap((lesson) => lesson.exercises);

describe('the lessons of the factory', () => {
    it.each(exercises.map((each) => [each.id, each] as const))(
        '%s takes what is right and nothing else, and says why',
        async (id, task) => {
            expect(offered(task).length + RIGHT[id].length).toBeGreaterThan(1);
            for (const right of RIGHT[id])
                expect(await answer(task, right), right).toBe(true);
            for (const other of offered(task))
                if (!RIGHT[id].includes(other))
                    expect(await answer(task, other), other).toBe(false);
            if (task.type !== 'tiles')
                expect(
                    offered(task).some((each) => RIGHT[id].includes(each)),
                ).toBe(true);
            expect(task.why.length).toBeGreaterThan(20);
        },
    );
    it('have their pictures, eight words, and a meaning for every first sentence', () => {
        for (const { scene, words, lines, rule } of lessons) {
            expect(existsSync(`public/journey/${scene.background}.webp`)).toBe(
                true,
            );
            for (const { who, pose } of scene.actors)
                expect(existsSync(`public${portrait(who, pose)}`)).toBe(true);
            expect(words).toHaveLength(8);
            expect(rule.text.length).toBeLessThanOrEqual(2);
            for (const { en, vi } of lines) expect(vi).not.toBe(en);
        }
        expect(Object.keys(RIGHT).toSorted()).toEqual(
            exercises.map(({ id }) => id).toSorted(),
        );
    });
});
