import { expect, it } from 'vitest';
import type { Message } from '@/features/room/api/chat';
import type { Timer } from '@/features/room/api/study';
import { guessActivity, isTest } from '@/features/room/utils/activity';
import { clockText, readClock, toSpan } from '@/features/room/utils/clock';
import { addDays, today } from '@/features/room/utils/day';
import {
    toCode,
    withLinks,
    withMessage,
    type MessagePages,
} from '@/features/room/utils/messages';

const start = Date.parse('2026-12-26T01:00:00Z');
const timer = (change: Partial<Timer> = {}) =>
    ({
        mode: 'POMODORO',
        status: 'RUNNING',
        phaseSeconds: 1500,
        elapsedMillis: 0,
        runningSince: '2026-12-26T01:00:00Z',
        ...change,
    }) as Timer;

it('counts down from the whole phase to nothing', () => {
    expect(readClock(timer(), start)).toEqual({ seconds: 1500, share: 1 });
    expect(readClock(timer(), start + 1_500).seconds).toBe(1499);
    expect(readClock(timer(), start + 750_000).share).toBe(0.5);
    expect(readClock(timer(), start + 9_000_000)).toEqual({
        seconds: 0,
        share: 0,
    });
    // This device is a little behind the server.
    expect(readClock(timer(), start - 3_000).seconds).toBe(1500);
});

it('stands still while paused', () => {
    const paused = timer({
        status: 'PAUSED',
        elapsedMillis: 600_000,
        runningSince: null,
    });
    expect(readClock(paused, start)).toEqual(readClock(paused, start + 1e6));
    expect(readClock(paused, start).seconds).toBe(900);
});

it('counts up without an end in free study', () => {
    const free = timer({ mode: 'FREE', elapsedMillis: 5_000 });
    expect(readClock(free, start + 4_000_000).seconds).toBe(4005);
});

it('writes times people can read', () => {
    expect(clockText(1500)).toBe('25:00');
    expect(clockText(9)).toBe('00:09');
    expect(clockText(3900)).toBe('1:05:00');
    expect(toSpan(3959)).toEqual({ hours: 1, minutes: 5 });
});

it('knows the day where the learner lives', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(today('Asia/Ho_Chi_Minh')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

it('guesses from the page what somebody does', () => {
    expect(guessActivity('/review', false)).toBe('VOCABULARY');
    expect(guessActivity('/listening/3', false)).toBe('LISTENING');
    expect(guessActivity('/attempts/3', false)).toBe('MOCK_TEST');
    expect(guessActivity('/attempts', false)).toBe('STUDYING');
    expect(guessActivity('/review', true)).toBe('RESTING');
    expect(isTest('/attempts/3')).toBe(true);
    expect(isTest('/attempts/3/result')).toBe(false);
});

it('makes links of addresses and leaves everything else as text', () => {
    expect(withLinks('xem https://bandup.vn/a?b=1. Nhé')).toEqual([
        { text: 'xem ', link: false },
        { text: 'https://bandup.vn/a?b=1', link: true },
        { text: '. Nhé', link: false },
    ]);
    expect(withLinks('<b>javascript:alert(1)</b>')).toEqual([
        { text: '<b>javascript:alert(1)</b>', link: false },
    ]);
});

it('finds the code in whatever was pasted', () => {
    expect(toCode(' abcd-efgh ')).toBe('ABCDEFGH');
    expect(toCode('https://bandup.vn/rooms/join/ABCDEFGH')).toBe('ABCDEFGH');
    expect(toCode('  ')).toBe('');
});

const message = (id: string, content = id) => ({ id, content }) as Message;
const pages = (...all: Message[][]): MessagePages => ({
    pages: all,
    pageParams: all.map(() => undefined),
});

it('puts messages where they belong', () => {
    const old = pages([message('5'), message('3')], [message('2')]);
    expect(withMessage(old, message('6'))?.pages[0].map((m) => m.id)).toEqual([
        '6',
        '5',
        '3',
    ]);
    // Two people wrote at once and the frames crossed.
    expect(withMessage(old, message('4'))?.pages[0].map((m) => m.id)).toEqual([
        '5',
        '4',
        '3',
    ]);
    expect(withMessage(old, message('2', 'new'))?.pages[1][0].content).toBe(
        'new',
    );
    expect(withMessage(old, message('1'))).toBe(old);
    expect(withMessage(undefined, message('1'))).toBeUndefined();
    expect(withMessage(pages([]), message('1'))?.pages[0]).toHaveLength(1);
});
