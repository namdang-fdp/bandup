// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameContext } from '@/features/journey/components/game';
import { LessonPage } from '@/features/journey/components/lesson';
import { TaskView } from '@/features/journey/components/tasks';
import type { Exercise } from '@/features/journey/data/lesson';
import { createJourneySound } from '@/features/journey/engine/sound';
import { loadPlaces } from '@/features/journey/logic/places';
import { sentence } from '@/features/journey/street/logic/sentence';
import { timeTrain } from '@/features/journey/worlds/time-train';
import { setup, write } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
// The picture needs WebGL; the lesson does not need the picture.
vi.mock('@/features/journey/components/stage', () => ({ Stage: () => null }));

/** Every answer that is right, written down apart from the data. */
const RIGHT: Record<string, string[]> = {
    'tt1-1': ['was sleeping'],
    'tt1-2': ['heard'],
    'tt1-3a': ['Việc dài'],
    'tt1-3b': ['Việc ngắn'],
    'tt1-3c': ['Việc dài'],
    'tt1-3d': ['Việc ngắn'],
    'tt1-4': ['see'],
    'tt1-5': [
        'what were you doing when the train stopped',
        'when the train stopped what were you doing',
    ],
    'tt1-6': ['who took the hands'],
    'tt1-7': ['were waiting'],
    'tt2-1': ['has opened'],
    'tt2-2': ['yet'],
    'tt2-3': ['for'],
    'tt2-4': ['since'],
    'tt2-5': ['took'],
    'tt2-6': ['have you ever seen the sea', 'have you seen the sea'],
    'tt2-7': ['I have never taken a train', 'never have I taken a train'],
    'tt3-1': ['had left'],
    'tt3-2': ['Somebody left a screw on the floor.'],
    'tt3-3': ['had disappeared'],
    'tt3-4': ['been'],
    'tt3-5': [
        'he had opened the clock before we got on',
        'before we got on he had opened the clock',
    ],
    'tt3-6': [
        'the soup was cold because she had made it too early',
        'because she had made it too early the soup was cold',
    ],
    'tt3-7': ['had had'],
    'tt4-1': ['He was reading.'],
    'tt4-2': ['It had eaten some carrot.'],
    'tt4-3': ['No, he had been on it before.'],
    'tt4-4': ['lost'],
    'tt4-5': [
        'while we were looking for the turtle I found a ticket',
        'I found a ticket while we were looking for the turtle',
    ],
    'tt4-6': ['have been', "'ve been"],
    'tt4-7': ['Yes, I have. I missed one last year.'],
};
/** What people put together when they have not got the rule yet. */
const WRONG: Record<string, string[]> = {
    'tt1-5': ['what you were doing when the train stopped'],
    'tt1-6': ['who did took'],
    'tt2-6': ['have you ever saw the sea'],
    'tt2-7': ['I never have taken a train', 'I have never taking a train'],
    'tt3-5': ['before he had opened the clock we got on'],
    'tt3-6': ['because the soup was cold she had made it too early'],
    'tt4-5': ['while I found a ticket we were looking for the turtle'],
};

const screen = setup();
const sound = createJourneySound();
let mounted = 0;
const press = (button?: Element | null) =>
    act(async () => (button as HTMLElement).click());

/** Gives an answer with the buttons that are there. */
async function give(task: Exercise, given: string) {
    if (task.type === 'gap') {
        await write(document.querySelector('input')!, given);
        await press(document.querySelector('[data-play=check]'));
    } else if (task.type === 'tiles') {
        for (let left = given; left;) {
            const tile = [
                ...document.querySelectorAll<HTMLButtonElement>(
                    '[data-play=tile]:not(:disabled)',
                ),
            ]
                .filter((b) => `${left} `.startsWith(`${b.textContent} `))
                .toSorted(
                    (a, b) => b.textContent!.length - a.textContent!.length,
                )[0];
            expect(tile, `${task.id}: ${left}`).toBeDefined();
            left = left.slice(tile.textContent!.length).trim();
            await press(tile);
        }
    } else
        await press(
            [...document.querySelectorAll('[data-play=option]')].find(
                (b) => b.textContent === given,
            ),
        );
}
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
    await give(task, given);
    expect(heard, `${task.id}: ${given}`).toHaveBeenCalledOnce();
    return heard.mock.calls[0][0];
}
function offered(task: Exercise): string[] {
    if (task.type === 'choice' || task.type === 'match') return task.options;
    if (task.type === 'gap') return task.chips;
    return [];
}

const lessons = await Promise.all(
    Object.values(timeTrain.lessons).map(
        async (load) => (await load!()).lesson,
    ),
);
const all = lessons.flatMap(({ exercises }) => exercises);

describe('the exercises of the train', () => {
    it.each(all.map((e) => [e.id, e] as const))(
        '%s takes every right answer and no other',
        async (id, task) => {
            for (const right of RIGHT[id])
                expect(await answer(task, right), right).toBe(true);
            const others = [...offered(task), ...(WRONG[id] ?? [])];
            if (task.type === 'tiles') expect(WRONG[id]).toBeDefined();
            for (const wrong of others.filter((o) => !RIGHT[id].includes(o)))
                expect(await answer(task, wrong), wrong).toBe(false);
            expect(task.why).not.toBe('');
        },
    );

    it('have a picture, a short rule, some words, and three kinds', () => {
        for (const { scene, rule, words, exercises } of lessons) {
            expect(existsSync(`public/journey/${scene.background}.webp`)).toBe(
                true,
            );
            expect(rule.text.length).toBeLessThanOrEqual(2);
            expect(words).toHaveLength(8);
            expect(
                new Set(exercises.map(({ type }) => type)).size,
            ).toBeGreaterThanOrEqual(3);
        }
    });
});

describe('the first sentence of a lesson', () => {
    it('has a meaning, whatever Bu built in the chapter before', async () => {
        const { built } = await timeTrain.spoken!();
        const known = lessons.flatMap(({ lines }) => lines.map(({ en }) => en));
        for (const question of built)
            for (const pieces of [question.answer, ...(question.also ?? [])])
                expect(known).toContain(sentence(question, pieces));
    });
});

describe('a whole lesson', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.stubGlobal('matchMedia', () => ({
            matches: true,
            addEventListener() {},
            removeEventListener() {},
        }));
        Element.prototype.scrollTo = () => {};
        Element.prototype.scrollIntoView = () => {};
        // jsdom plays nothing: the line counts as refused, as in a browser.
        HTMLMediaElement.prototype.play = () => Promise.reject(new Error());
        HTMLMediaElement.prototype.pause = () => {};
    });
    const go = (play: string) =>
        press(document.querySelector(`[data-play=${play}]`));

    it.each(lessons.map((lesson) => [lesson.id, lesson] as const))(
        '%s goes on after every right answer, to the end',
        async (id, { exercises }) => {
            await screen.render(
                <LessonPage id="time-train" n={id.slice('lesson-'.length)} />,
            );
            await go('next');
            await go('next');
            for (const task of exercises) {
                expect(
                    document.querySelector(`[data-task=${task.id}]`),
                ).not.toBeNull();
                await give(task, RIGHT[task.id][0]);
                expect(
                    document.querySelector('[data-feedback=right]')
                        ?.textContent,
                ).toContain(task.why);
                await go('next');
            }
            await go('finish');
            expect(loadPlaces('time-train').done).toEqual([id]);
        },
    );
});
