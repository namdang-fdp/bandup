import { describe, expect, it } from 'vitest';
import voices from '@/features/journey/data/voices.json';
import { existsSync } from 'node:fs';
import { BLAMED, voiceKey, VOICES } from '@/features/journey/data/cast';
import { clues, levels } from '@/features/journey/data/levels';
import { sideLevel } from '@/features/journey/data/side';
import { SUSPECTS, type Task } from '@/features/journey/data/types';
import {
    letterProblems,
    matches,
    mightSentence,
    pick,
    whoSentence,
} from '@/features/journey/logic/grade';
import { draw, finish, fresh, next } from '@/features/journey/logic/progress';

const every = (culprit: (typeof SUSPECTS)[number]) =>
    levels(culprit).flatMap((l) => [...(l.warmup?.tasks ?? []), ...l.tasks]);

/** Whether a question has an answer that is among what is offered. */
function answerable(task: Task): boolean {
    switch (task.type) {
        case 'choice':
        case 'speak':
            return !!task.options[task.answer];
        case 'gap':
            return task.chips.some((chip) => matches(chip, task.accept));
        case 'match':
            return task.answers.every((a) => task.options.includes(a));
        case 'heard':
            return !!task.parts[task.answer];
        case 'evidence':
            return task.answer.every((id) =>
                task.proof.some((p) => p.id === id),
            );
        case 'write':
            return task.rule === 'who'
                ? whoSentence(task.sample)
                : mightSentence(task.sample);
        case 'letter':
            return !letterProblems(task.sample, task.words).length;
        default:
            return true;
    }
}

describe('the map', () => {
    it.each(SUSPECTS)('can be solved when %s did it', (culprit) => {
        const all = every(culprit);
        expect(all.filter((task) => !answerable(task))).toEqual([]);
        expect(new Set(all.map((t) => t.id)).size).toBe(all.length);
        expect(levels(culprit)).toHaveLength(14);
        expect(BLAMED[culprit]).not.toBe(culprit);
    });

    it.each(SUSPECTS)('links only cards that are there, %s', (culprit) => {
        const level = levels(culprit)[9];
        const link = level.tasks.find((t) => t.type === 'link')!;
        if (link.type !== 'link' || level.desk.type !== 'documents')
            throw new Error('level 10');
        const ids = [
            ...level.desk.cards.map((c) => c.id),
            ...SUSPECTS.map((s) => `said-${s}`),
        ];
        expect(ids).toEqual(expect.arrayContaining(link.answer));
    });

    it.each(SUSPECTS)('shows every proof before the boss, %s', (culprit) => {
        const found = levels(culprit)
            .slice(0, 13)
            .flatMap((l) => l.clues);
        expect(found).toEqual(
            expect.arrayContaining(['paper', 'camera', 'note', 'faces']),
        );
        expect(found.every((id) => clues(culprit)[id])).toBe(true);
    });

    it('says less than the voice budget, and every voice has a name', () => {
        const lines = SUSPECTS.flatMap((c) =>
            levels(c).flatMap((l) => [...l.intro, ...l.hook]),
        );
        const spoken = new Map(
            lines
                .filter((line) => VOICES[line.who])
                .map((line) => [voiceKey(line.who, line.en), line.en]),
        );
        expect([...spoken.values()].join('').length).toBeLessThan(10_000);
    });

    it('builds a side path from what was missed', () => {
        const side = sideLevel('grammar', ['6-1', '6-2'], levels('nam'));
        expect(side.tasks.map((t) => t.id).slice(0, 2)).toEqual(['6-1', '6-2']);
        expect(side.tasks).toHaveLength(8);
    });
});

describe('marking', () => {
    it('takes short and long forms, any case and apostrophe', () => {
        expect(matches('  Hadn’t GONE. ', ['had not gone'])).toBe(true);
        expect(matches("he'd left", ['he had left'])).toBe(true);
        expect(matches("he'd help", ['he would help'])).toBe(true);
        expect(matches('has gone', ['had not gone'])).toBe(false);
    });

    it('wants "who" with a verb that fits, and a name', () => {
        expect(whoSentence('The person who took my parcel is Nam.')).toBe(true);
        expect(whoSentence('the person who hates rain is Ms. Hoa')).toBe(true);
        expect(whoSentence('The person who take my parcel is Nam.')).toBe(
            false,
        );
        expect(whoSentence('The person who took it is here.')).toBe(false);
    });

    it('wants a third form after "might have"', () => {
        expect(mightSentence('He might have forgotten it.')).toBe(true);
        expect(mightSentence("She mightn't have seen it")).toBe(true);
        expect(mightSentence('He might have forget it.')).toBe(false);
        expect(mightSentence('He might forget it.')).toBe(false);
    });

    it('counts the words of the letter', () => {
        expect(letterProblems('I will go.', ['investigate'])).toEqual([
            'short',
            'words',
        ]);
    });
});

describe('a spoken sentence', () => {
    const three = [
        'You left the parcel at the door, didn’t you?',
        'It wasn’t open, was it?',
        'Where did you buy that helmet?',
    ];
    it('is found when right or nearly right', () => {
        expect(pick('you left the parcel at the door did not you', three)).toBe(
            0,
        );
        expect(pick('it was not open was it', three)).toBe(1);
        expect(pick('left parcel at door', three)).toBe(0);
    });
    it('is nothing after silence or other words', () => {
        expect(pick('', three)).toBe(-1);
        expect(pick('banana yellow tomorrow', three)).toBe(-1);
    });
});

describe('progress', () => {
    it('draws somebody else for the next game', () => {
        for (const random of [0, 0.49, 0.99]) {
            expect(draw('nam', () => random)).not.toBe('nam');
        }
    });

    it('opens a side path after three wrong answers', () => {
        const game = finish(fresh('tu'), 1, ['a', 'b', 'c'], 'vocabulary');
        expect(game.side).toEqual(['vocabulary']);
        expect(finish(fresh('tu'), 1, ['a'], 'vocabulary').side).toEqual([]);
        expect(next(game.done, 1)).toBe(2);
        expect(next([1, 2, 3], 1)).toBe(4);
    });
});

describe('voices', () => {
    it('has a file for every listed voice, and one for each line of the story', () => {
        for (const key of voices)
            expect(existsSync(`public/journey/voice/${key}.mp3`), key).toBe(
                true,
            );
        const spoken = SUSPECTS.flatMap((culprit) =>
            levels(culprit).flatMap((level) => [...level.intro, ...level.hook]),
        ).filter((line) => VOICES[line.who]);
        for (const line of spoken)
            expect(voices, line.en).toContain(voiceKey(line.who, line.en));
    });
});
