// @vitest-environment jsdom
import { act } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { SafeHtml } from '@/components/safe-html';

it('shows sanitized HTML after hydration without a mismatch', async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const element = (
        <SafeHtml className="a" html={'<b onclick="alert(1)">x</b>'} />
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(element);
    expect(container.innerHTML).toBe('<div class="a"></div>');

    const onRecoverableError = vi.fn();
    await act(async () => {
        hydrateRoot(container, element, { onRecoverableError });
    });
    expect(container.innerHTML).toBe('<div class="a"><b>x</b></div>');
    expect(onRecoverableError).not.toHaveBeenCalled();
});
