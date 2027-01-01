// @vitest-environment node
import { existsSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { film } from '@/features/journey/street/play-2/data/film';
import { createTalk } from '@/features/journey/street/engine/talk';

it('is no longer than 20 seconds, and every line has time to be read', () => {
    const total = film.reduce((sum, { seconds }) => sum + seconds, 0);
    expect(total).toBeGreaterThan(12);
    expect(total).toBeLessThanOrEqual(20);
    for (const { picture, seconds, lines, title } of film) {
        expect(existsSync(`public/journey/${picture}.webp`)).toBe(true);
        lines.forEach(({ at, line }, i) => {
            const until = lines[i + 1]?.at ?? title ?? seconds;
            expect(until - at, line.en).toBeGreaterThan(2);
        });
    }
});

afterEach(() => vi.useRealTimers());

it('keeps a line on the screen while the game waits', async () => {
    vi.useFakeTimers();
    const show = vi.fn();
    const talk = createTalk(
        async () => {},
        () => 1000,
        show,
        () => {},
    );
    const line = { who: 'bu', en: 'One', vi: 'Một' } as const;
    void talk.play([line, { ...line, en: 'Two' }]);
    await vi.advanceTimersByTimeAsync(500);
    talk.hold(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(show).toHaveBeenCalledTimes(1);
    talk.hold(false);
    await vi.advanceTimersByTimeAsync(700);
    expect(show).toHaveBeenCalledTimes(2);
});
