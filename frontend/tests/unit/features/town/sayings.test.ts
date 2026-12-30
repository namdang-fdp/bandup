import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Message } from '@/features/room/api/chat';
import { gestures, poseOf } from '@/features/town/engine/gestures';
import { createSayings, SAID } from '@/features/town/live/sayings';

const words = (id: string, content: string | null, more = {}) =>
    ({
        id,
        userId: 'an',
        content,
        deleted: content === null,
        editedAt: null,
        ...more,
    }) as Message;
let sayings: ReturnType<typeof createSayings>;
const shown = () => sayings.all().get('an')?.message?.text;

beforeEach(() => {
    vi.useFakeTimers();
    sayings = createSayings(() => Date.now());
});
afterEach(() => vi.useRealTimers());

it('keeps words for six seconds from the last ones', () => {
    sayings.hear(words('1', 'Một'));
    vi.advanceTimersByTime(4_000);
    sayings.hear(words('2', 'Hai'));
    vi.advanceTimersByTime(4_000);
    expect(shown()).toBe('Hai');
    vi.advanceTimersByTime(SAID);
    expect(sayings.all().size).toBe(0);
});

it('corrects and removes what is shown, but says nothing twice', () => {
    sayings.hear(words('1', 'Một'));
    sayings.hear(words('1', 'Mốt', { editedAt: 'now' }));
    expect(shown()).toBe('Mốt');
    vi.advanceTimersByTime(SAID);
    // A reaction sends the message again.
    sayings.hear(words('1', 'Mốt'));
    sayings.hear(words('0', 'Cũ', { editedAt: 'now' }));
    expect(shown()).toBeUndefined();
    sayings.hear(words('2', 'Hai'));
    sayings.hear(words('2', null));
    expect(shown()).toBeUndefined();
});

it('shows a gesture next to words, each for its own time', () => {
    sayings.hear(words('1', 'Một'));
    sayings.see('an', 'WAVE');
    vi.advanceTimersByTime(1_000);
    expect(sayings.gesture('an')).toEqual({ kind: 'WAVE', ms: 1_000 });
    vi.advanceTimersByTime(2_000);
    expect(sayings.gesture('an')).toBeUndefined();
    expect(shown()).toBe('Một');
});

it('holds still for who wants less motion', () => {
    for (const gesture of gestures)
        expect(poseOf(gesture, 700, true)).toEqual(poseOf(gesture, 0, true));
    expect(poseOf('WAVE', 700)).not.toEqual(poseOf('WAVE', 0));
});
