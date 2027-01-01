import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { portrait } from '@/features/journey/data/cast';
import { ifForest } from '@/features/journey/worlds/if-forest';

const lessons = await Promise.all(
    Object.values(ifForest.lessons).map(async (load) => (await load!()).lesson),
);

it.each(lessons.map((lesson) => [lesson.id, lesson] as const))(
    '%s has a right answer and a reason for everything',
    (_id, { scene, exercises, words, rule, lines }) => {
        expect(existsSync(`public/journey/${scene.background}.webp`)).toBe(
            true,
        );
        for (const { who, pose } of scene.actors)
            expect(existsSync(`public${portrait(who, pose)}`)).toBe(true);
        expect(rule.text.length).toBeLessThanOrEqual(2);
        expect(lines.length).toBeGreaterThan(0);
        expect(words).toHaveLength(8);
        expect(new Set(exercises.map(({ id }) => id)).size).toBe(
            exercises.length,
        );
        for (const task of exercises) {
            expect(task.why.length, task.id).toBeGreaterThan(15);
            if (task.type === 'choice' || task.type === 'speak')
                expect(task.options[task.answer], task.id).toBeDefined();
            if (task.type === 'match')
                expect(task.options).toEqual(
                    expect.arrayContaining(task.answers),
                );
            if (task.type === 'gap') {
                expect(task.chips).toContain(task.accept[0]);
                expect(task.prompt.en).toContain('___');
            }
            if (task.type === 'tiles')
                for (const order of task.also ?? [])
                    for (const piece of order)
                        expect([
                            ...task.answer,
                            ...(task.extra ?? []),
                        ]).toContain(piece);
        }
    },
);

it('reads aloud only what somebody of this world says', async () => {
    const said: string[] = [];
    const walk = (value: unknown) => {
        if (!value || typeof value !== 'object') return;
        const { who, en } = value as Record<string, unknown>;
        if (typeof who === 'string') {
            expect([...Object.keys(people), 'bu']).toContain(who);
            said.push(String(en));
        }
        Object.values(value).forEach(walk);
    };
    const { cast: people } =
        await import('@/features/journey/worlds/if-forest/cast');
    walk((await ifForest.spoken!()).lines);
    expect(said.length).toBeGreaterThan(20);
    for (const text of said) expect(text).not.toBe('');
});
