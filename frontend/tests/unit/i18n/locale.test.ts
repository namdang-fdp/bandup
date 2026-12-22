// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest';
import { readLocaleCookie, writeLocaleCookie } from '@/i18n/locale';

beforeEach(() => writeLocaleCookie(null));

it('reads back the written locale and forgets it on null', () => {
    expect(readLocaleCookie()).toBeNull();
    document.cookie = 'OTHER_NEXT_LOCALE=vi';
    writeLocaleCookie('en');
    expect(readLocaleCookie()).toBe('en');
    writeLocaleCookie(null);
    expect(readLocaleCookie()).toBeNull();
});

it.each(['xx', '', 'EN', '../en'])('ignores the value "%s"', (value) => {
    document.cookie = `NEXT_LOCALE=${value}; path=/`;
    expect(readLocaleCookie()).toBeNull();
});
