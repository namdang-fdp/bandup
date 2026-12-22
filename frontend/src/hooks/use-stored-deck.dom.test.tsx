// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { useStoredDeck } from './use-stored-deck';

function Title() {
    return useStoredDeck('1')?.title ?? 'missing';
}

it('keeps an open deck when another tab clears the storage', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    localStorage.setItem('deck:1', '{"title":"Deck","cards":[]}');
    const container = document.createElement('div');
    const root = createRoot(container);
    await act(async () => root.render(<Title />));
    expect(container.textContent).toBe('Deck');

    localStorage.clear();
    await act(async () => root.render(<Title />));
    expect(container.textContent).toBe('Deck');
});
