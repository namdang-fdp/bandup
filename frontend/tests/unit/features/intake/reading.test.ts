import { expect, it } from 'vitest';
import {
    newVersionHref,
    nextToRead,
    readingHref,
} from '@/features/intake/reading';
import { review, waiting } from './fixtures';

const at = (type: string, changes = {}) =>
    readingHref(review([], { type }), waiting(1, changes));

it('knows where each type is read', () => {
    const query = '?package=p-1&item=i-1';
    expect(at('TEST')).toBe(`/admin/tests/test-1${query}`);
    expect(at('DECK')).toBe(`/admin/decks/test-1${query}`);
    expect(at('IDEA_QUESTION')).toBe(`/admin/ideas/test-1${query}`);
    expect(at('LESSON')).toBe(`/admin/lessons/test-1${query}`);
    expect(at('POST')).toBe(`/admin/blog/test-1${query}`);
});

it('leads nowhere for a newer type or what is private again', () => {
    expect(at('SONG')).toBeUndefined();
    expect(at('DECK', { content: null })).toBeUndefined();
    const content = {
        contentId: 'd-1',
        title: 'Đề',
        state: 'DRAFT',
        newVersion: null,
    };
    expect(at('DECK', { content })).toBeUndefined();
});

it('leads to a new version only while it waits for a review', () => {
    const to = (type: string, state?: 'DRAFT' | 'IN_REVIEW') =>
        newVersionHref(type, {
            contentId: 'test-1',
            title: 'Đề',
            state: 'PUBLISHED',
            newVersion: state ? { contentId: 'test-2', state } : null,
        });
    expect(to('TEST', 'IN_REVIEW')).toBe('/admin/tests/test-2');
    expect(to('TEST', 'DRAFT')).toBeUndefined();
    expect(to('TEST')).toBeUndefined();
    expect(to('SONG', 'IN_REVIEW')).toBeUndefined();
});

it('offers samples of every type first', () => {
    const items = [
        waiting(1, { group: 'NEEDS_REVIEW' }),
        waiting(2, { sample: true }),
        waiting(3),
    ];
    const next = (type: string, current?: string) =>
        nextToRead(review(items, { type }), current)?.id;
    expect(next('LESSON')).toBe('i-2');
    expect(next('LESSON', 'i-2')).toBe('i-1');
    expect(next('SONG')).toBeUndefined();
});
