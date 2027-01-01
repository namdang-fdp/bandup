import { existsSync } from 'node:fs';
import { Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { LESSONS } from '@/features/journey/data/lessons';
import { portrait, VOICES } from '@/features/journey/data/cast';
import type { Line } from '@/features/journey/data/types';
import { sentence } from '@/features/journey/street/logic/sentence';
import { ruleIsland } from '@/features/journey/worlds/rule-island';
import {
    judge,
    type Ask,
} from '@/features/journey/worlds/rule-island/place/asks';
import { orders } from './rule-island-tools';

// Node has no canvas to write on.
vi.mock('@/features/town/engine/sign', () => ({
    signTexture: () => new Texture(),
}));

const { built, lines } = (await ruleIsland.spoken!()) as {
    built: Ask[];
    lines: unknown[];
};

/** Everything with a speaker and words, at any depth. */
function* linesIn(value: unknown): Generator<Line> {
    if (!value || typeof value !== 'object') return;
    const item = value as Partial<Line>;
    if (typeof item.who === 'string' && typeof item.en === 'string')
        yield item as Line;
    for (const each of Object.values(value)) yield* linesIn(each);
}

describe.each(built.map((ask) => [sentence(ask, ask.answer), ask] as const))(
    '“%s”',
    (_text, ask) => {
        it('takes only what is right, and has a reason for everything else', () => {
            const right = [ask.answer, ...(ask.also ?? [])].map((answer) =>
                sentence(ask, answer),
            );
            const found = new Set<string>();
            for (const row of orders(ask)) {
                const verdict = judge(ask, row);
                expect(verdict.right, verdict.text).toBe(
                    right.includes(verdict.text),
                );
                if (verdict.right) found.add(verdict.text);
                expect(
                    verdict.reply.en.length * verdict.reply.vi.length,
                ).toBeGreaterThan(0);
                expect(verdict.why.vi.length).toBeGreaterThan(10);
            }
            // Every right answer can be laid with the pieces on offer.
            expect([...found].toSorted()).toEqual(
                [...new Set(right)].toSorted(),
            );
            expect(ask.pieces.length).toBeLessThanOrEqual(9);
            // The last slip fits everything.
            const last = ask.wrong.at(-1)!;
            expect(last.is ?? last.piece).toBeUndefined();
        });
        it('can be wrong in every way it knows', () => {
            const replies = new Set(
                [...orders(ask)].map((row) => judge(ask, row).why),
            );
            for (const { why } of ask.wrong) expect(replies).toContain(why);
        });
    },
);

it('has Vietnamese, a voice and a face for every line', () => {
    const all = [...linesIn(lines), ...linesIn(built)];
    expect(all.length).toBeGreaterThan(20);
    for (const line of all) {
        expect(line.vi, line.en).toMatch(/\S/);
        expect(VOICES[line.who], line.who).toBeDefined();
    }
});

describe.each(Object.entries(ruleIsland.lessons))('lesson %s', (n, load) => {
    it('has pictures, reasons, and ids of its own', async () => {
        const { lesson } = await load!();
        expect(lesson.after).toBe(`play-${n}`);
        expect(
            existsSync(`public/journey/${lesson.scene.background}.webp`),
        ).toBe(true);
        for (const { who, pose } of lesson.scene.actors)
            expect(existsSync(`public${portrait(who, pose)}`)).toBe(true);
        const others = LESSONS.flatMap(({ exercises }) =>
            exercises.map(({ id }) => id),
        );
        for (const exercise of lesson.exercises) {
            expect(others).not.toContain(exercise.id);
            expect(exercise.id).toMatch(new RegExp(`^ri${n}-`));
            expect(exercise.why.length).toBeGreaterThan(15);
            if (exercise.type === 'match')
                for (const answer of exercise.answers)
                    expect(exercise.options).toContain(answer);
            if (exercise.type === 'gap')
                for (const answer of exercise.accept)
                    expect(exercise.chips).toContain(answer);
            if (exercise.type === 'choice')
                expect(exercise.options[exercise.answer]).toBeDefined();
        }
        // What you build in the chapter is known here, with its meaning.
        const own = (await import(
            `@/features/journey/worlds/rule-island/play-${n}/spoken.ts`
        )) as { built: Ask[] };
        const known = lesson.lines.map(({ en }) => en);
        for (const ask of own.built)
            for (const answer of [ask.answer, ...(ask.also ?? [])])
                expect(known).toContain(sentence(ask, answer));
    });
});
