// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
    parseAnswer,
    pendingAnswers,
    type Answer,
} from '@/features/practice/utils/pending-answers';

const answer = (text: string): Answer => ({
    choices: [],
    text,
    markedForReview: false,
});
const key = (question: string, user = 'u-1', attempt = 'a-1') =>
    `bandup.answer.${user}.${attempt}.${question}`;
const texts = (store: ReturnType<typeof pendingAnswers>) =>
    Object.fromEntries(
        [...store.read()].map(([id, raw]) => [id, parseAnswer(raw)!.text]),
    );

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it('forgets only what was sent', () => {
    const store = pendingAnswers('u-1', 'a-1');
    store.write('q-1', answer('one'));
    store.write('q-2', answer('two'));
    const sent = new Map(store.read());
    store.write('q-2', answer('two, changed'));
    store.settle(sent);
    expect(texts(store)).toEqual({ 'q-2': 'two, changed' });
    expect(Object.keys(localStorage)).toEqual([key('q-2')]);
});

it('clears this attempt of this user and nothing else', () => {
    for (const other of [key('q-1', 'u-2'), key('q-1', 'u-1', 'a-2')])
        localStorage.setItem(other, JSON.stringify(answer('theirs')));
    const store = pendingAnswers('u-1', 'a-1');
    store.write('q-1', answer('mine'));
    expect(texts(store)).toEqual({ 'q-1': 'mine' });
    store.clear();
    expect(store.read().size).toBe(0);
    expect(Object.keys(localStorage)).toHaveLength(2);
});

it('still works, without lasting, when the browser refuses to store', () => {
    const store = pendingAnswers('u-1', 'a-1');
    expect(store.durable).toBe(true);
    store.write('q-1', answer('stored'));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError');
    });
    store.write('q-1', answer('newer'));
    expect(store.durable).toBe(false);
    expect(texts(store)).toEqual({ 'q-1': 'newer' });
    store.settle(new Map(store.read()));
    // Not even the older text of the same question comes back.
    expect(store.read().size).toBe(0);
    expect(store.durable).toBe(true);
});

it('skips what it cannot read', () => {
    localStorage.setItem(key('q-1'), '{oops');
    localStorage.setItem(key('q-2'), '{"text":1}');
    localStorage.setItem(key('q-3'), JSON.stringify(answer('fine')));
    expect(texts(pendingAnswers('u-1', 'a-1'))).toEqual({ 'q-3': 'fine' });
});

it('gives the same map until something changes', () => {
    const store = pendingAnswers('u-1', 'a-1');
    store.write('q-1', answer('one'));
    const before = store.read();
    expect(store.read()).toBe(before);
    store.write('q-1', answer('two'));
    expect(store.read()).not.toBe(before);
});

it('tells what another tab wrote and what it is done with', () => {
    const store = pendingAnswers('u-1', 'a-1');
    const heard = vi.fn();
    const stop = store.subscribe(heard);
    const raw = JSON.stringify(answer('theirs'));
    const emit = (init: StorageEventInit) =>
        window.dispatchEvent(new StorageEvent('storage', init));
    emit({ key: key('q-1'), newValue: raw });
    expect(heard).toHaveBeenLastCalledWith({ questionId: 'q-1' });
    emit({ key: key('q-1'), oldValue: raw, newValue: null });
    expect(heard).toHaveBeenLastCalledWith({
        questionId: 'q-1',
        removed: answer('theirs'),
    });
    emit({ key: key('q-1', 'u-2'), newValue: raw });
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
    emit({ key: key('q-1'), newValue: raw });
    expect(heard).toHaveBeenCalledTimes(2);
});
