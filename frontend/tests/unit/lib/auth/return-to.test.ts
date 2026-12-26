// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { rememberPlace, takePlace } from '@/lib/auth/return-to';

afterEach(() => {
    sessionStorage.clear();
    vi.useRealTimers();
});

it('leads back once', () => {
    history.replaceState(null, '', '/blog/bai-mot?x=1');
    rememberPlace('#comments');
    expect(takePlace()).toBe('/blog/bai-mot#comments');
    expect(takePlace()).toBeNull();
});

it('forgets after half an hour', () => {
    vi.useFakeTimers();
    rememberPlace();
    vi.advanceTimersByTime(31 * 60_000);
    expect(takePlace()).toBeNull();
});

it('never leaves the site, whatever is stored', () => {
    for (const path of ['//evil.test', '/\\evil.test', 'https://evil.test']) {
        sessionStorage.setItem('return-to', JSON.stringify([Date.now(), path]));
        expect(takePlace()).toBeNull();
    }
    sessionStorage.setItem('return-to', 'not json');
    expect(takePlace()).toBeNull();
});
