// @vitest-environment jsdom
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import en from '../../../messages/en.json';
import vi from '../../../messages/vi.json';
import { pick } from '@/i18n/pick';
import { TextProvider } from '@/i18n/text-provider';

describe('pick', () => {
    const messages = { a: { x: '1', y: { z: '2', w: '3' } }, b: '4' };

    it('takes only what is named', () => {
        expect(pick(messages, ['a.y.z', 'b'])).toEqual({
            a: { y: { z: '2' } },
            b: '4',
        });
    });

    it('takes the texts directly under a name without its groups', () => {
        expect(pick(messages, ['a.*', 'a.y.w'])).toEqual({
            a: { x: '1', y: { w: '3' } },
        });
    });

    it('keeps the whole of a name next to a part of it', () => {
        expect(pick(messages, ['a', 'a.y.z'])).toEqual({ a: messages.a });
        expect(pick(messages, ['a.y.z', 'a'])).toEqual({ a: messages.a });
        expect(messages.a.y).toEqual({ z: '2', w: '3' });
    });

    it('refuses a name that does not exist', () => {
        expect(() => pick(messages, ['a.q'])).toThrow('a.q');
    });
});

function Words() {
    const status = useTranslations('status');
    const blog = useTranslations('blog');
    return [status('home'), blog('signIn'), blog('signUp')].join(' | ');
}

it.each([
    ['vi', vi],
    ['en', en],
] as const)('adds to the texts around it in %s', (locale, messages) => {
    expect(
        renderToString(
            <NextIntlClientProvider
                locale={locale}
                timeZone="Asia/Ho_Chi_Minh"
                messages={pick(messages, ['status', 'blog.signIn'])}
            >
                <TextProvider messages={pick(messages, ['blog.signUp'])}>
                    <Words />
                </TextProvider>
            </NextIntlClientProvider>,
        ),
    ).toBe(
        [messages.status.home, messages.blog.signIn, messages.blog.signUp].join(
            ' | ',
        ),
    );
});
