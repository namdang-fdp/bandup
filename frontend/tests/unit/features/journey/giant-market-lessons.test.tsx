// @vitest-environment jsdom
import { existsSync } from 'node:fs';
import { act, type ReactNode } from 'react';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameContext } from '@/features/journey/components/game';
import { LessonPage } from '@/features/journey/components/lesson';
import { TaskView } from '@/features/journey/components/tasks';
import type { Exercise } from '@/features/journey/data/lesson';
import { createJourneySound } from '@/features/journey/engine/sound';
import { loadPlaces } from '@/features/journey/logic/places';
import { giantMarket } from '@/features/journey/worlds/giant-market';
import { setup, write } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
// The picture needs WebGL; the lesson does not need the picture.
vi.mock('@/features/journey/components/stage', () => ({
    Stage: ({ children }: { children?: ReactNode }) => children ?? null,
}));

const lessons = await Promise.all(
    Object.values(giantMarket.lessons).map(
        async (load) => (await load!()).lesson,
    ),
);
/** Every answer that is right, as the script has it. */
const RIGHT: Record<string, string[]> = {
    'gm1-1': ['much'],
    'gm1-2': ['a few'],
    'gm1-3a': ['đếm được'],
    'gm1-3b': ['không đếm được'],
    'gm1-3c': ['đếm được'],
    'gm1-3d': ['không đếm được'],
    'gm1-3e': ['đếm được'],
    'gm1-3f': ['không đếm được'],
    'gm1-4': ['bottles'],
    'gm1-5': ['any'],
    'gm1-6': [
        'there is too much salt in the soup',
        'in the soup there is too much salt',
    ],
    'gm1-7': ['is'],
    'gm2-1': ['an'],
    'gm2-2': ['The'],
    'gm2-3': ['an'],
    'gm2-4': ['The'],
    'gm2-5': ['cows'],
    'gm2-6': [
        'she bought an umbrella at the market',
        'at the market she bought an umbrella',
    ],
    'gm2-7': ['the'],
    'gm3-1': ['cheaper'],
    'gm3-2': ['most expensive'],
    'gm3-3': ['as'],
    'gm3-4': ['better'],
    'gm3-5': ['the hen is bigger than the cat'],
    'gm3-6': ["this bag isn't as big as that one"],
    'gm3-7': ['my chair is older than my desk'],
    'gm4-1': ['too'],
    'gm4-2': ['big enough'],
    'gm4-3': ['enough money'],
    'gm4-4': ['the box is too heavy to carry'],
    'gm4-5': [
        'could you please send me a new one',
        'could you send me a new one please',
        'please could you send me a new one',
    ],
    'gm4-6': ['Yours faithfully,'],
    'gm4-7': [
        'Dear Sir or Madam, I bought a hat from your shop last week. But it is too small. Could you please send me a bigger one? Yours faithfully,',
    ],
};
/** Pieces in an order that is not right. */
const WRONG: Record<string, string[]> = {
    'gm1-6': ['there is too many salt in the soup'],
    'gm2-6': ['she bought a umbrella at the market'],
    'gm3-5': ['the cat is bigger than the hen'],
    'gm3-6': ["this bag isn't as big than that one"],
    'gm3-7': ['my desk is older than my chair'],
    'gm4-4': ['the box is enough heavy to carry'],
    'gm4-5': ['you could please send me a new one'],
    'gm4-7': [
        'Dear Sir or Madam, But it is too small. I bought a hat from your shop last week. Could you please send me a bigger one? Yours faithfully,',
    ],
};

const sound = createJourneySound();
const screen = setup();
let mounted = 0;
beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener() {},
        removeEventListener() {},
    }));
    Element.prototype.scrollTo = () => {};
    Element.prototype.scrollIntoView = () => {};
    HTMLMediaElement.prototype.play = () => Promise.reject(new Error());
    HTMLMediaElement.prototype.pause = () => {};
});

const press = (button?: Element | null) =>
    act(async () => (button as HTMLElement).click());
const one = (play: string) => document.querySelector(`[data-play=${play}]`);

async function give(task: Exercise, given: string) {
    if (task.type === 'gap') {
        await write(document.querySelector('input')!, given);
        await press(one('check'));
    } else if (task.type === 'tiles') {
        let left = given;
        while (left) {
            const tile = [
                ...document.querySelectorAll<HTMLButtonElement>(
                    '[data-play=tile]:not(:disabled)',
                ),
            ]
                .filter((b) => left.startsWith(b.textContent!))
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

// A wrong order is taken back after 700 ms, also when the task is gone. Without this it happens when
// there is no window any more, and that makes the whole run fail.
afterAll(() => new Promise((done) => setTimeout(done, 800)));

const exercises = lessons.flatMap((lesson) => lesson.exercises);

describe('the lessons of the giant market', () => {
    it.each(exercises.map((e) => [e.id, e] as const))(
        '%s takes every right answer and no other',
        async (id, task) => {
            for (const right of RIGHT[id])
                expect(await answer(task, right), right).toBe(true);
            const offered =
                task.type === 'choice' || task.type === 'match'
                    ? task.options
                    : task.type === 'gap'
                      ? task.chips
                      : [];
            const wrong = [...offered, ...(WRONG[id] ?? [])].filter(
                (each) => !RIGHT[id].includes(each),
            );
            expect(wrong.length).toBeGreaterThan(0);
            for (const each of wrong)
                expect(await answer(task, each), each).toBe(false);
            expect(task.why.length).toBeGreaterThan(10);
        },
    );

    it('have a picture, a short rule and eight words', () => {
        expect(exercises.map(({ id }) => id)).toEqual(Object.keys(RIGHT));
        for (const { scene, rule, words, lines } of lessons) {
            expect(existsSync(`public/journey/${scene.background}.webp`)).toBe(
                true,
            );
            expect(rule.text.length).toBeLessThanOrEqual(2);
            expect(words).toHaveLength(8);
            expect(lines.every(({ vi }) => vi)).toBe(true);
        }
    });

    it.each(Object.keys(giantMarket.lessons))(
        'lets you finish lesson %s',
        async (n) => {
            const lesson = lessons[Number(n) - 1];
            await screen.render(<LessonPage id="giant-market" n={n} />);
            await press(one('next'));
            await press(one('next'));
            for (const task of lesson.exercises) {
                await give(task, RIGHT[task.id][0]);
                expect(
                    document.querySelector('[data-feedback=right]')
                        ?.textContent,
                    task.id,
                ).toContain(task.why);
                await press(one('next'));
            }
            await press(one('finish'));
            expect(loadPlaces('giant-market').done).toContain(lesson.id);
        },
    );
});
