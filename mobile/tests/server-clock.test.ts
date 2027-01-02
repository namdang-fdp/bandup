import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { digits, followServer, secondsTo, serverNow } from '~/lib/server-clock';

const at = (time: string) => Date.parse(`2026-12-30T${time}Z`);
const header = (time: string) => new Date(at(time)).toUTCString();

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(at('08:00:00'));
    followServer(header('08:00:00'));
});
afterEach(() => void vi.useRealTimers());

test('counts on the clock of the server, not of the phone', () => {
    // The phone is ten minutes behind.
    followServer(header('08:10:00'));
    expect(secondsTo('2026-12-30T08:30:00Z')).toBe(20 * 60);
    vi.advanceTimersByTime(90_000);
    expect(secondsTo('2026-12-30T08:30:00Z')).toBe(20 * 60 - 90);
    expect(secondsTo('2026-12-30T08:11:00Z')).toBe(0);
});
test('is corrected when somebody sets the clock of the phone', () => {
    vi.setSystemTime(at('07:00:00'));
    followServer(header('08:00:01'));
    expect(serverNow()).toBe(at('08:00:01'));
});
test('does not jump because the header has whole seconds', () => {
    const before = serverNow();
    followServer(header('07:59:59'));
    expect(serverNow()).toBe(before);
});
test('ignores a header that is no date', () => {
    const before = serverNow();
    followServer('soon');
    expect(serverNow()).toBe(before);
});
test('shows hours only when there are any', () => {
    expect([9, 249, 3600, 3849].map(digits)).toEqual([
        '00:09',
        '04:09',
        '1:00:00',
        '1:04:09',
    ]);
});
