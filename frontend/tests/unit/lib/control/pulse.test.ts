import { expect, it } from 'vitest';
import { forAdmins } from '@/features/identity/components/admin-only';
import { pagePattern } from '@/lib/control/use-pulse';

it('never tells which test, person or article is open', () => {
    expect(pagePattern('/practice', {})).toBe('/practice');
    expect(pagePattern('/practice/6f1c', { id: '6f1c' })).toBe(
        '/practice/[id]',
    );
    expect(pagePattern('/u/an-nguyen', { handle: 'an-nguyen' })).toBe(
        '/u/[handle]',
    );
    expect(pagePattern('/a/x/y', { rest: ['x', 'y'] })).toBe(
        '/a/[rest]/[rest]',
    );
});

it('keeps administrators to the pages for managing', () => {
    expect(forAdmins('/admin/tests/1')).toBe(true);
    expect(forAdmins('/my/tests')).toBe(true);
    expect(forAdmins('/home')).toBe(false);
    expect(forAdmins('/administrator')).toBe(false);
    expect(forAdmins('/speaking')).toBe(false);
});
