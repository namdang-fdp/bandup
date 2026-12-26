import { describe, expect, it } from 'vitest';
import {
    planSpeech,
    silentPlan,
    speechAt,
    type Word,
} from '@/features/speaking/stage/speech';

function spoken(text: string, length = 300): Word[] {
    return text
        .split(' ')
        .map((word, index) => [word, index * (length + 50), length]);
}

describe('what head and hands do', () => {
    const text = 'Thank you. Where do you usually spend your weekends?';
    const plan = planSpeech(spoken(text), text, () => 0);

    it('asks with an open hand and raised brows', () => {
        expect(plan.gestures.map(({ name }) => name)).toEqual(['offer']);
        const last = 8 * 350;
        expect(speechAt(plan, last + 150).brow).toBeGreaterThan(0.9);
        expect(speechAt(plan, 500).brow).toBe(0);
    });

    it('nods to words with a meaning only', () => {
        const words = spoken(text);
        for (const { at } of plan.nods)
            expect(words.find(([, ms]) => ms === at)?.[0]).toMatch(
                /usually|spend|weekends/,
            );
    });

    it('keeps gestures apart in a long text', () => {
        const long = Array.from(
            { length: 12 },
            (_, i) => `Sentence number ${i} explains something.`,
        ).join(' ');
        const { gestures, nods } = planSpeech(spoken(long), long);
        expect(gestures.length).toBeGreaterThan(3);
        for (const [i, gesture] of gestures.entries()) {
            const next = gestures[i + 1];
            if (!next) continue;
            expect(next.at - gesture.at).toBeGreaterThanOrEqual(3000);
            expect(next.name).not.toBe(gesture.name);
        }
        for (const [i, nod] of nods.entries())
            if (nods[i + 1])
                expect(nods[i + 1].at - nod.at).toBeGreaterThanOrEqual(1100);
    });

    it('lives with words that do not match the text, and with none', () => {
        expect(
            planSpeech(spoken('one two three four'), 'Hello?').questions,
        ).toHaveLength(1);
        expect(planSpeech([], 'Hello.')).toEqual(silentPlan);
        expect(speechAt(silentPlan, 100)).toEqual({
            nod: 0,
            side: 0,
            glance: 0,
            brow: 0,
            beat: 0,
        });
    });
});
