import { expect, it } from 'vitest';
import type { AiUsage } from '@/features/admin/api/admin';
import { groupOf, sumUp, towardsCap } from '@/features/admin/utils/ai-costs';
import { amountOf, refuses } from '@/features/admin/utils/amounts';
import { eachDay, endOfDay, shift } from '@/features/admin/utils/days';

const row = (day: string, feature: string, usd: number) =>
    ({ day, feature, usd, calls: 2, failed: 1 }) as AiUsage;

it('puts every step of the ledger with its feature', () => {
    expect(
        ['writing-grading', 'speaking-reply', 'test-import'].map(groupOf),
    ).toEqual(['writing', 'speaking', 'tests']);
    expect(
        ['speech-assessment', 'clip-preparation', 'clip-translation'].map(
            groupOf,
        ),
    ).toEqual(['pronunciation', 'pronunciation', 'pronunciation']);
    expect(groupOf('something-new')).toBe('other');
});

it('keeps quiet days and adds up what was spent', () => {
    const { days, groups, usd, calls, failed } = sumUp(
        [
            row('2026-12-30', 'writing-grading', 1),
            row('2026-12-30', 'writing-reading', 0.5),
            row('2027-01-01', 'speech-assessment', 2),
        ],
        { from: '2026-12-30', to: '2027-01-01' },
    );
    expect(days.map(({ writing }) => writing)).toEqual([1.5, 0, 0]);
    expect(groups.pronunciation).toBe(2);
    expect([usd, calls, failed]).toEqual([3.5, 6, 3]);
});

it('leaves preparing content out of what counts towards the cap', () => {
    expect(
        towardsCap([
            row('2027-01-02', 'clip-preparation', 10),
            row('2027-01-02', 'clip-translation', 1),
            row('2027-01-02', 'word-sound', 1),
            row('2027-01-02', 'speech-assessment', 2),
        ]),
    ).toBe(2);
});

it('counts days across months', () => {
    expect(shift('2026-03-01', -1)).toBe('2026-02-28');
    expect(eachDay({ from: '2026-12-31', to: '2027-01-02' })).toEqual([
        '2026-12-31',
        '2027-01-01',
        '2027-01-02',
    ]);
    expect(endOfDay('')).toBeUndefined();
});

it('refuses the numbers Spring refuses', () => {
    const money = { min: 0, max: 100, whole: false, optional: true };
    expect(amountOf('12,5')).toBe(12.5);
    expect(refuses(money, '')).toBeUndefined();
    expect(refuses({ ...money, optional: false }, ' ')).toBe('needed');
    expect(refuses(money, 'ten')).toBe('notNumber');
    expect(refuses(money, '101')).toBe('range');
    expect(refuses(money, '1.234')).toBe('cents');
    expect(refuses({ ...money, whole: true }, '1.5')).toBe('whole');
    expect(refuses(money, '1.25')).toBeUndefined();
});
