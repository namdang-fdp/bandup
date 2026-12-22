// @vitest-environment jsdom
import { expect, it } from 'vitest';

it('clears stored decks before any page can render one', async () => {
    localStorage.setItem('deck:1', '{"title":"Private","cards":[]}');
    localStorage.setItem('theme', 'dark');
    await import('./client-layout');
    expect(localStorage.getItem('deck:1')).toBeNull();
    expect(localStorage.getItem('theme')).toBe('dark');
});
