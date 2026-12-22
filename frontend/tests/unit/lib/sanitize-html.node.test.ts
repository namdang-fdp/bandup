import { expect, it } from 'vitest';
import { sanitizeHtml } from '@/lib/sanitize-html';

it('returns nothing when there is no DOM to sanitize with', () => {
    expect(sanitizeHtml('<b>x</b>')).toBe('');
});
