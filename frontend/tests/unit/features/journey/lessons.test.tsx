// @vitest-environment jsdom
import { act } from 'react';
import { existsSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameContext } from '@/features/journey/components/game';
import { LessonPage } from '@/features/journey/components/lesson';
import { TaskView } from '@/features/journey/components/tasks';
import { LESSONS, type Exercise } from '@/features/journey/data/lessons';
import { levels } from '@/features/journey/data/levels';
import { createJourneySound } from '@/features/journey/engine/sound';
import { openingLine } from '@/features/journey/logic/lesson';
import { loadPlaces } from '@/features/journey/logic/places';
import { router } from '../../navigation';
import { setup, write } from '../../render';

vi.mock('next/navigation', () => import('../../navigation'));
// The picture needs WebGL; the lesson does not need the picture.
vi.mock('@/features/journey/components/stage', () => ({ Stage: () => null }));

/** Every answer that is right, written down apart from the data. */
const RIGHT: Record<string, string[]> = {
    'l1-1': ['signal'],
    'l1-2': ['hang up'],
    'l1-3': ["Hey, my parcel's gone!"],
    'l1-4': ['report a missing parcel.'],
    'l1-5': ['call', 'phone', 'ring', 'text', 'message', 'email', 'write'],
    'l1-6': ['Could you send me a bigger image, please?'],
    'l1-7': ['We were cut off, so I am calling you back.'],
    'l2-1': ['did you start'],
    'l2-2': ["didn't you"],
    'l2-3': ['whose umbrella is magenta.'],
    'l2-4': ['where he works every night.'],
    'l2-5': ['who', 'that'],
    'l2-6': ['Could you tell me where you were at eight?'],
    'l2-7': [
        'The person who looks after the gate is Mr. Tu.',
        'The person who brought the parcel is Nam.',
        'The person who hates the rain is Ms. Hoa.',
    ],
    'l3-1': ['told'],
    'l3-2': ['had left', 'left'],
    'l3-3': ['would', 'was going to'],
    'l3-4': ['where she had been.'],
    'l3-5': ['not to tell', 'to not tell'],
    'l3-6': ['I asked her if she had seen the parcel.'],
    // What is written between the opening and the closing.
    'l3-7': [
        'I am sorry about the noise. I will investigate the theatre tonight and talk to the people who use it. If there is a problem, I will sort it out quickly. I will contact you tomorrow.',
    ],
    'l4-1': ['must have'],
    'l4-2': ["can't have"],
    'l4-3': ['must have taken it.'],
    'l4-4': ['might', 'may', 'could'],
    'l4-5': ['turned', 'switched', 'put', 'left'],
    'l4-6': ["The box can't have walked away on its own."],
    'l4-7': [
        'Somebody might have moved the parcel.',
        "It might've fallen down.",
    ],
};
/** What people write when they have not got the rule yet. */
const WRONG: Record<string, string[]> = {
    'l1-5': ['calling'],
    'l2-5': ['whom', 'where'],
    'l2-7': ['The person who look after the gate is Mr. Tu.'],
    'l3-2': ['has left', 'leave'],
    'l3-3': ['will', 'would to'],
    'l3-5': ['to not told', 'not tell'],
    'l3-7': [
        'I will investigate it and sort it out.',
        'I am sorry about the noise. I investigate the theatre tonight and talk to the people who use it. If there is a problem, I sort it out quickly. I contact you tomorrow morning.',
    ],
    'l4-4': ['might to'],
    'l4-5': ['turns'],
    'l4-7': ['He might have go home.', 'He might move it.'],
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
    if (task.type === 'gap' || task.type === 'write') {
        await write(document.querySelector('input, textarea')!, given);
        await press(document.querySelector('[data-play=check]'));
    } else if (task.type === 'tiles') {
        let left = given;
        while (left) {
            const tile = [
                ...document.querySelectorAll<HTMLButtonElement>(
                    '[data-play=tile]:not(:disabled)',
                ),
            ].find((b) => left.startsWith(b.textContent!))!;
            left = left.slice(tile.textContent!.length).trim();
            await press(tile);
        }
    } else if (task.type === 'letter') {
        const pick = (text: string) =>
            press(
                [...document.querySelectorAll('button')].find(
                    (b) => b.textContent === text,
                ),
            );
        await pick('Thank you for your letter.');
        await pick('say you will investigate');
        await pick('say you will report back');
        await write(document.querySelector('textarea')!, given);
        await pick('Yours sincerely,');
        const send = document.querySelector('[data-play=send]');
        if (send) await press(send);
    } else
        await press(
            [...document.querySelectorAll('[data-play=option]')].find(
                (b) => b.textContent === given,
            ),
        );
    expect(heard, `${task.id}: ${given}`).toHaveBeenCalledOnce();
    return heard.mock.calls[0][0];
}

/** What is offered but not right. For pieces: the same pieces the other way round. */
function offered(task: Exercise): string[] {
    if (task.type === 'choice' || task.type === 'match') return task.options;
    if (task.type === 'gap') return task.chips;
    if (task.type === 'tiles') return [task.answer.toReversed().join(' ')];
    return [];
}

const exercises = LESSONS.flatMap((lesson) => lesson.exercises);

describe('the exercises', () => {
    it.each(exercises.map((e) => [e.id, e] as const))(
        '%s takes every right answer and no other',
        async (id, task) => {
            for (const right of RIGHT[id])
                expect(await answer(task, right), right).toBe(true);
            const others = [...offered(task), ...(WRONG[id] ?? [])];
            for (const wrong of others.filter((o) => !RIGHT[id].includes(o)))
                expect(await answer(task, wrong), wrong).toBe(false);
            // One of the offered answers is right, and the reason is there.
            if (task.type === 'gap')
                expect(task.chips.some((c) => RIGHT[id].includes(c))).toBe(
                    true,
                );
            expect(task.why).not.toBe('');
        },
    );

    it('are five to seven in a lesson, of three kinds at least', () => {
        for (const { exercises, words, rule } of LESSONS) {
            expect(exercises.length).toBeGreaterThanOrEqual(5);
            expect(exercises.length).toBeLessThanOrEqual(7);
            expect(
                new Set(exercises.map((e) => e.type)).size,
            ).toBeGreaterThanOrEqual(3);
            expect(words.length).toBeGreaterThanOrEqual(6);
            expect(words.length).toBeLessThanOrEqual(8);
            expect(rule.text.length).toBeLessThanOrEqual(2);
        }
        expect(new Set(exercises.map((e) => e.id)).size).toBe(
            Object.keys(RIGHT).length,
        );
    });

    it('have their pictures', () => {
        for (const { scene } of LESSONS) {
            expect(existsSync(`public/journey/${scene.background}.webp`)).toBe(
                true,
            );
        }
    });
});

describe('the first sentence', () => {
    const [, second] = LESSONS;
    it('is the one you got wrong most in the chapter before', () => {
        const { line, misses } = openingLine(second, [
            { place: 'play-1', text: 'Not this one.', misses: 9 },
            { place: 'play-2', text: 'Did you ring the bell?', misses: 1 },
            {
                place: 'play-2',
                text: "It wasn't open, was it?",
                misses: 3,
            },
        ]);
        expect(line.vi).toBe('Gói hàng không bị mở, phải không?');
        expect(misses).toBe(3);
    });
    it('is one of the script before you have played', () => {
        expect(openingLine(second, [])).toEqual({
            line: second.lines[0],
            misses: 0,
        });
    });
    it('is shown without a meaning when nobody wrote one', () => {
        const { line } = openingLine(second, [
            { place: 'play-2', text: 'Who are you?', misses: 1 },
        ]);
        expect(line).toEqual({
            who: 'bu',
            en: 'Who are you?',
            vi: 'Who are you?',
        });
    });
    it('knows every question Bu builds for Nam', () => {
        const known = second.lines.map(({ en }) => en);
        for (const task of levels('nam')[2].tasks) {
            if (task.type === 'tiles')
                expect(known).toContain(task.answer.join(' '));
            if (task.type === 'choice')
                expect(known).toContain(
                    task.prompt.en.replace('___', task.options[task.answer]),
                );
        }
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
    const press = (play: string) =>
        act(async () =>
            document.querySelector<HTMLElement>(`[data-play=${play}]`)!.click(),
        );

    it('says why, asks the same again, and ends on the map', async () => {
        await screen.render(<LessonPage n={1} />);
        await press('next');
        await press('next');
        const pick = (text: string) =>
            act(async () =>
                [...document.querySelectorAll('button')]
                    .find((b) => b.textContent === text)!
                    .click(),
            );
        await pick('image');
        const said = document.querySelector('[data-feedback=wrong]');
        expect(said?.textContent).toBe(LESSONS[0].exercises[0].why);
        expect(document.querySelector('[data-task=l1-1]')).not.toBeNull();
        await pick('signal');
        await press('next');
        await pick('hang up');
        await press('next');
        await pick("Hey, my parcel's gone!");
        await press('next');
        await pick('report a missing parcel.');
        await press('next');
        await pick('call');
        await press('check');
        await press('next');
        for (const piece of ['Could you', 'send me', 'a bigger image,'])
            await pick(piece);
        await pick('please?');
        await press('next');
        for (const piece of ['We were', 'cut off,', 'so I am'])
            await pick(piece);
        await pick('calling you back.');
        await press('next');
        expect(loadPlaces().done).toEqual([]);
        await press('finish');
        expect(loadPlaces().done).toEqual(['lesson-1']);
        expect(router.push).toHaveBeenCalledWith('/journey/detective-town');
    });
});
