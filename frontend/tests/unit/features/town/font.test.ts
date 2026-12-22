import { afterEach, expect, it, vi } from 'vitest';
import { loadFont } from '@/features/town/engine/font';

afterEach(() => vi.unstubAllGlobals());

it('waits for the letters with Vietnamese marks', async () => {
    const load = vi.fn(async () => []);
    vi.stubGlobal('document', { fonts: { load } });
    await loadFont('Sign');
    expect(load).toHaveBeenCalledWith('800 64px Sign', 'Ngõ Bậc cà phê');
});

it('lets the scene open when the font cannot be downloaded', async () => {
    const load = vi.fn(async () => {
        throw new Error('offline');
    });
    vi.stubGlobal('document', { fonts: { load } });
    await expect(loadFont('Sign')).resolves.toBeUndefined();
});
