import { describe, expect, it } from 'vitest';
import type { Badge } from '~/features/engagement/api';
import { nextBadge, shareOf } from '~/features/engagement/badges';
import { times, toHabitForm } from '~/features/engagement/habit';
import type { DeckSummary, Direction } from '~/features/vocabulary/api';
import { nextStep } from '~/features/vocabulary/next-step';
import { together } from '~/lib/together';

const due = (direction: Direction, dueCount: number) => ({
    direction,
    dueCount,
    newCount: 0,
    waitingCount: 0,
});
const deck = (id: string, more: Partial<DeckSummary> = {}) =>
    ({
        id,
        itemCount: 8,
        knownCount: 0,
        lastStudiedAt: null,
        ...more,
    }) as DeckSummary;

describe('what comes next', () => {
    it('is the words that are due, in the direction that has some', () => {
        expect(
            nextStep([due('EN_VI', 0), due('VI_EN', 3)], [deck('a')]),
        ).toEqual({ kind: 'review', direction: 'VI_EN', count: 3 });
        expect(nextStep([due('EN_VI', 2), due('VI_EN', 3)], [])).toMatchObject({
            direction: 'EN_VI',
            count: 5,
        });
    });
    it('is then the deck studied last, unless all of it is known', () => {
        const none = [due('EN_VI', 0), due('VI_EN', 0)];
        const old = deck('old', { lastStudiedAt: '2026-12-01T00:00:00Z' });
        const last = deck('last', { lastStudiedAt: '2026-12-29T00:00:00Z' });
        expect(nextStep(none, [old, deck('new'), last])).toMatchObject({
            deck: { id: 'last' },
        });
        expect(
            nextStep(none, [{ ...last, knownCount: 8 }, deck('new')]),
        ).toMatchObject({ deck: { id: 'new' } });
        expect(nextStep(none, [{ ...last, knownCount: 8 }])).toEqual({
            kind: 'library',
        });
    });
});

describe('habit and badges', () => {
    it('offers every half hour from five to eleven', () => {
        expect(times.slice(0, 2)).toEqual(['05:00', '05:30']);
        expect(times.at(-1)).toBe('23:00');
    });
    it('starts with what the site suggests', () => {
        expect(
            toHabitForm({
                goalMinutes: null,
                reminderEnabled: false,
                reminderTime: null,
            } as Parameters<typeof toHabitForm>[0]),
        ).toEqual({
            goalMinutes: 20,
            reminderEnabled: false,
            reminderTime: '20:00',
        });
    });
    it('goes for the closest badge that is open', () => {
        const badge = (code: string, progress: number, earnedOn?: string) =>
            ({
                code,
                progress,
                target: 10,
                earnedOn: earnedOn ?? null,
            }) as unknown as Badge;
        expect(
            nextBadge([
                badge('a', 3),
                badge('b', 8),
                badge('c', 10, '2026-12-01'),
            ])?.code,
        ).toBe('b');
        // Never full before the server says so.
        expect(shareOf(badge('d', 10))).toBeLessThan(1);
        expect(nextBadge([badge('c', 0, '2026-12-01')])).toBeUndefined();
    });
});

describe('together', () => {
    const query = <T>(data: T | undefined, error: Error | null = null) => ({
        data,
        error,
        isFetching: false,
        refetch: () => {},
    });
    it('has data only once every part has some', () => {
        expect(together(query(1), query('a')).data).toEqual([1, 'a']);
        expect(together(query(1), query(undefined)).data).toBeUndefined();
    });
    it('keeps showing what there was when a later check fails', () => {
        const failed = together(query(1, new Error('offline')), query(2));
        expect(failed.data).toEqual([1, 2]);
        expect(failed.error?.message).toBe('offline');
    });
});
