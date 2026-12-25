// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { reportActivity } from '@/features/practice/api/attempts';
import {
    activityLog,
    activitySent,
    fit,
    timeId,
    type ActivityEvent,
} from '@/features/practice/utils/activity';
import { ApiError } from '@/lib/api/errors';

vi.mock('@/features/practice/api/attempts');
const report = vi.mocked(reportActivity);
const kept = () =>
    Object.keys(localStorage).filter((key) =>
        key.startsWith('bandup.activity.'),
    );
const offline = new ApiError(null, 'NETWORK_ERROR');

beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
});

it('makes ids of version 7 that sort by time', () => {
    const [early, late] = [
        timeId(1_700_000_000_000),
        timeId(1_700_000_000_001),
    ];
    expect(early).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(parseInt(early.replaceAll('-', '').slice(0, 12), 16)).toBe(
        1_700_000_000_000,
    );
    expect(early < late).toBe(true);
});

it('drops old drafts first, then the oldest', () => {
    const event = (id: string, type: string, text = '') =>
        ({ id, type, payload: { text } }) as ActivityEvent;
    const all = [
        event('1', 'TAB_HIDDEN'),
        event('2', 'WRITING_DRAFT', 'x'.repeat(100)),
        event('3', 'WRITING_DRAFT', 'x'.repeat(100)),
        event('4', 'TAB_VISIBLE'),
    ];
    const size = (events: ActivityEvent[]) =>
        events.reduce((sum, one) => sum + JSON.stringify(one).length + 1, 2);
    const ids = (room: number) => fit(all, room).map(({ id }) => id);
    expect(ids(size(all))).toEqual(['1', '2', '3', '4']);
    expect(ids(size(all) - 1)).toEqual(['1', '3', '4']);
    expect(ids(size([all[3]]))).toEqual(['4']);
    expect(ids(0)).toEqual([]);
});

it('keeps what could not be sent, and sends it with the same ids later', async () => {
    report.mockRejectedValue(offline);
    const log = activityLog('u-1', 'a-1');
    log.record('TAB_HIDDEN');
    expect(await log.flush()).toBe(false);
    expect(kept()).toHaveLength(1);
    const [, [first]] = report.mock.calls[0];

    // Another learner on this computer does not send it.
    report.mockReset();
    expect(await activitySent('u-2', 'a-9')).toBe(true);
    expect(report).not.toHaveBeenCalled();
    expect(await activitySent('u-1', 'a-9')).toBe(true);
    expect(report.mock.calls).toEqual([['a-1', [first]]]);
    expect(kept()).toEqual([]);
});

it('sends at most a hundred at a time and forgets what is refused', async () => {
    report.mockRejectedValue(offline);
    const log = activityLog('u-1', 'a-1');
    for (let i = 0; i < 130; i++) log.record('TAB_HIDDEN');
    await log.flush();
    report.mockReset();
    report.mockRejectedValueOnce(new ApiError(400, 'INVALID_REQUEST'));
    expect(await log.flush()).toBe(true);
    expect(report.mock.calls.map(([, events]) => events.length)).toEqual([
        100, 30,
    ]);
    expect(kept()).toEqual([]);
});

it('waits as long as the server asks', async () => {
    report.mockRejectedValueOnce(
        new ApiError(429, 'RATE_LIMITED', undefined, 30),
    );
    const log = activityLog('u-1', 'a-1');
    log.record('TAB_HIDDEN');
    expect(await log.flush()).toBe(false);
    expect(await log.flush()).toBe(false);
    expect(report).toHaveBeenCalledTimes(1);
});

it('works on in a browser that keeps nothing', async () => {
    const blocked = vi
        .spyOn(Storage.prototype, 'setItem')
        .mockImplementation(() => {
            throw new DOMException('no', 'SecurityError');
        });
    const log = activityLog('u-1', 'a-1');
    log.record('TAB_HIDDEN');
    log.keep();
    expect(await log.flush()).toBe(true);
    blocked.mockRestore();
});
