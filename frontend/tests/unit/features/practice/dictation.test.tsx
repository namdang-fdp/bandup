// @vitest-environment jsdom
import { act } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import * as attempts from '@/features/practice/api/attempts';
import * as api from '@/features/practice/api/dictations';
import { Dictation } from '@/features/practice/components/dictation';
import { ApiError } from '@/lib/api/errors';
import messages from '../../../../messages/vi.json';
import { button, click, settle, setup, text, write } from '../../render';
import { clip } from './fixtures';

vi.mock('next/navigation', () => import('../../navigation'));
vi.mock('@/features/practice/api/attempts');
vi.mock('@/features/practice/api/dictations');

const t = messages.practice.dictation;
const screen = setup();
const getClip = vi.mocked(api.getClip);
const check = vi.mocked(api.checkSentence);

const said = ['The train is late.', 'Wait here.', 'It leaves soon.'];
type Check = api.DictationCheck;
const right = (index: number): Check => ({
    index,
    sentence: said[index],
    typed: said[index],
    correctWords: said[index].split(' ').length,
    totalWords: said[index].split(' ').length,
    words: said[index]
        .split(' ')
        .map((word) => ({ status: 'CORRECT', expected: word, typed: word })),
});
const detail = (
    tried: Check[] = [],
    audioUrls = ['/1.mp3'],
): api.DictationDetail => ({
    id: 'c-2',
    partCode: 'LISTENING_PART_1',
    title: null,
    audioUrls,
    wordCounts: [4, 2, 3],
    tried,
});
const open = () => screen.render(<Dictation testId="t-1" clipId="c-2" />);
const box = () => document.querySelector('textarea')!;
const press = async (init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
        ...init,
    });
    await act(async () => void box().dispatchEvent(event));
    await settle();
    return event;
};

beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(attempts.getTest).mockResolvedValue({
        id: 't-1',
        title: 'Ga tàu buổi sáng',
    } as attempts.TestOverview);
    vi.mocked(api.listClips).mockResolvedValue([clip('c-1'), clip('c-2')]);
    getClip.mockResolvedValue(detail());
    check.mockImplementation(async (_test, _clip, index) => right(index));
});

it('opens at the first sentence that was not tried', async () => {
    getClip.mockResolvedValue(detail([right(0), right(2)]));
    await open();
    expect(text()).toContain('Ga tàu buổi sáng');
    expect(text()).toContain('Phần 1, đoạn 2');
    expect(text()).toContain('Câu 2 trên 3');
    expect(text()).toContain('2 từ');
    expect(box().value).toBe('');
    expect(text()).not.toContain(t.allDone);
});

it('opens a finished clip at sentence 1 with the total', async () => {
    getClip.mockResolvedValue(detail([right(0), right(1), right(2)]));
    await open();
    expect(text()).toContain('Câu 1 trên 3');
    expect(text()).toContain(t.allDone);
    expect(text()).toContain('Đúng 9/9 từ');
});

it('checks with Enter, stays to show the result, and goes on with Enter', async () => {
    await open();
    await write(box(), 'the train is late');
    expect((await press()).defaultPrevented).toBe(true);
    expect(check.mock.calls).toEqual([['t-1', 'c-2', 0, 'the train is late']]);
    expect(text()).toContain('Câu 1 trên 3');
    expect(text()).toContain('Đúng 4/4 từ');
    expect(document.activeElement).toBe(button(t.next));
    await click(t.next);
    expect(text()).toContain('Câu 2 trên 3');
    expect(document.activeElement).toBe(box());
    await click(t.previous);
    expect(text()).toContain('Đúng 4/4 từ');
});

it('never makes a line break, never sends nothing, and leaves Enter to an input method', async () => {
    await open();
    expect((await press()).defaultPrevented).toBe(true);
    await write(box(), '   ');
    await press();
    expect(button(t.check)).toHaveProperty('disabled', true);
    await write(box(), 'the');
    expect((await press({ isComposing: true })).defaultPrevented).toBe(false);
    expect(check).not.toHaveBeenCalled();
    expect((await press({ shiftKey: true })).defaultPrevented).toBe(true);
});

it('tells the four kinds of words apart by shape and in words', async () => {
    check.mockResolvedValue({
        ...right(0),
        typed: 'The trains is very',
        correctWords: 2,
        words: [
            { status: 'CORRECT', expected: 'The', typed: 'The' },
            { status: 'WRONG', expected: 'train', typed: 'trains' },
            { status: 'CORRECT', expected: 'is', typed: 'is' },
            { status: 'MISSING', expected: 'late.', typed: null },
            { status: 'EXTRA', expected: null, typed: 'very' },
        ],
    });
    await open();
    await write(box(), 'The trains is very');
    await press();
    const marked = (tag: string) =>
        [...document.querySelectorAll(tag)].map((word) => word.textContent);
    expect(marked('del')).toEqual([`${t.wrong} trains`, `${t.extra} very`]);
    expect(marked('ins')).toEqual([
        `${t.expected} train`,
        `${t.missing} late.`,
    ]);
    expect(text()).toContain('Đúng 2/4 từ');
});

it('shows the answer only after asking, by sending nothing', async () => {
    check.mockResolvedValue({
        ...right(0),
        typed: '',
        correctWords: 0,
        words: right(0).words.map((word) => ({
            ...word,
            status: 'MISSING' as const,
            typed: null,
        })),
    });
    await open();
    await write(box(), 'the');
    await click(t.reveal);
    expect(check).not.toHaveBeenCalled();
    expect(text()).toContain(t.revealText);
    await click(t.revealConfirm);
    expect(check.mock.calls).toEqual([['t-1', 'c-2', 0, '']]);
    expect(text()).toContain('Đã xem đáp án, tính 0/4 từ đúng');
});

it('keeps the text when the check fails, and does not offer the answer again', async () => {
    check.mockRejectedValueOnce(new ApiError(null, 'NETWORK_ERROR'));
    await open();
    await write(box(), 'the train');
    await press();
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    expect(box().value).toBe('the train');
    await press();
    expect(text()).not.toContain(messages.errors.NETWORK_ERROR);
    expect(check).toHaveBeenCalledTimes(2);
    // Doing it again starts from the old text. Giving up here would wipe a good try.
    await click(t.redo);
    expect(box().value).toBe(said[0]);
    expect(text()).not.toContain('Đúng 4/4 từ');
    expect(button(t.reveal)).toBeUndefined();
    await click(messages.content.cancel);
    expect(text()).toContain('Đúng 4/4 từ');
});

it('sends again once when only the token was old', async () => {
    const denied = new ApiError(403, 'FORBIDDEN');
    check.mockRejectedValueOnce(denied);
    await open();
    await write(box(), 'the train');
    await press();
    expect(check).toHaveBeenCalledTimes(2);
    expect(text()).toContain('Đúng 4/4 từ');
    // Denied twice is a real refusal.
    check.mockRejectedValueOnce(denied).mockRejectedValueOnce(denied);
    await click(t.next);
    await write(box(), 'wait');
    await press();
    expect(check).toHaveBeenCalledTimes(4);
    expect(text()).toContain(messages.errors.FORBIDDEN);
    expect(box().value).toBe('wait');
});

it('sends at once while the browser is offline instead of waiting for it', async () => {
    check.mockRejectedValue(new ApiError(null, 'NETWORK_ERROR'));
    await open();
    window.dispatchEvent(new Event('offline'));
    await write(box(), 'the train');
    await press();
    expect(text()).toContain(messages.errors.NETWORK_ERROR);
    expect(box().value).toBe('the train');
    window.dispatchEvent(new Event('online'));
});

it('keeps the recordings while sentences change and asks for new links when one fails', async () => {
    getClip.mockResolvedValueOnce(detail([], ['/1.mp3', '/2.mp3']));
    await open();
    const players = [...document.querySelectorAll('audio')];
    expect(players).toHaveLength(2);
    await write(box(), 'the');
    await press();
    await click(t.next);
    expect([...document.querySelectorAll('audio')]).toEqual(players);
    expect(getClip).toHaveBeenCalledTimes(1);

    // The server had not heard of the check yet when it gave the new links.
    getClip.mockResolvedValue(detail([], ['/1b.mp3', '/2b.mp3']));
    await act(async () => void players[0].dispatchEvent(new Event('error')));
    await settle();
    expect(getClip).toHaveBeenCalledTimes(2);
    expect([...document.querySelectorAll('audio')]).toEqual(players);
    expect(players[0].getAttribute('src')).toBe('/1b.mp3');
    expect(text()).toContain('Câu 2 trên 3');
    await click(t.previous);
    expect(text()).toContain('Đúng 4/4 từ');
});

it('leads to the other clips after the last sentence', async () => {
    getClip.mockResolvedValue(detail([right(0), right(1)]));
    await open();
    await write(box(), 'it leaves soon');
    await press();
    expect(text()).toContain(t.allDone);
    expect(button(t.next)).toBeUndefined();
    expect(button(t.others)?.getAttribute('href')).toBe('/dictation?test=t-1');
});

it('goes back to the list as it was left', async () => {
    history.replaceState(null, '', '/dictation/t-1/c-2?exam=ALL&page=2');
    await open();
    expect(button(t.back)?.getAttribute('href')).toBe(
        '/dictation?exam=ALL&page=2&test=t-1',
    );
});

it.each([
    [409, 'TEST_NOT_OPEN', messages.errors.TEST_NOT_OPEN],
    [404, 'NOT_FOUND', messages.status.notFoundTitle],
])('leaves a way back after %s %s', async (status, code, said) => {
    getClip.mockRejectedValue(new ApiError(status, code));
    await open();
    expect(text()).toContain(said);
    expect(
        [...document.querySelectorAll('a')].map((a) => a.getAttribute('href')),
    ).toContain('/dictation');
});
