import { NextIntlClientProvider } from 'next-intl';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { papers } from '@/features/marketing/components/exam';
import { Landing } from '@/features/marketing/components/landing';
import { stepAt } from '@/features/marketing/hooks/use-scroll-step';
import en from '../../../../messages/en.json';
import viMessages from '../../../../messages/vi.json';

vi.mock('@/features/town/fonts', () => ({ signFamily: 'Sign' }));

const languages = { vi: viMessages, en };
type Locale = keyof typeof languages;

const page = (locale: Locale, signedIn = false, selling = false) =>
    renderToStaticMarkup(
        <NextIntlClientProvider
            locale={locale}
            messages={languages[locale]}
            timeZone="Asia/Ho_Chi_Minh"
        >
            <Landing signedIn={signedIn} selling={selling} language={null} />
        </NextIntlClientProvider>,
    );
const words = (html: string) => html.replace(/<[^>]+>/g, '');

it.each([
    [-0.2, 0],
    [0, 0],
    [0.16, 0],
    [0.17, 1],
    [0.5, 2],
    [0.84, 3],
    [1, 3],
    [1.3, 3],
])('at %f of the climb the visitor is at step %i of four', (p, step) => {
    expect(stepAt(p, 4)).toBe(step);
});

describe.each(['vi', 'en'] as const)('in %s', (locale) => {
    const t = languages[locale].landing;

    it('has every word of the climb without any script', () => {
        const text = words(page(locale));
        for (const said of [t.climb.steps, t.climb.b1, t.climb.b2, t.climb.c1])
            expect(text).toContain(said);
        for (const sentence of [
            'I usually bring túi vải to the market.',
            'I usually bring a cloth bag to the market.',
            'I usually bring a cloth bag to cut down on single-use plastic.',
            'I’ve got into the habit of carrying a cloth bag',
        ])
            expect(text).toContain(sentence);
    });

    it('links the purchase policy only while plans are sold', () => {
        expect(page(locale)).not.toContain('href="/purchase-policy"');
        expect(page(locale, false, true)).toContain('href="/purchase-policy"');
    });

    it('promises nothing that is still to come', () => {
        expect(words(page(locale))).not.toMatch(
            /sắp có|mở dần|đang xây|coming soon|being built|one by one/i,
        );
    });

    it('follows the missing word until it is known', () => {
        const text = words(page(locale));
        const { today, after, tomorrow, later } = t.words;
        for (const { when, text: said } of [today, after, tomorrow, later]) {
            expect(text).toContain(when);
            expect(text).toContain(said);
        }
    });

    it('gives the exam as long as its papers take', () => {
        const total = papers.reduce((sum, { minutes }) => sum + minutes, 0);
        expect(total).toBe(172);
        expect(t.exam.title).toContain(String(total));
    });
});

it('offers an account to a visitor, and never asks a member to sign in again', () => {
    const visitor = page('vi');
    expect(visitor).toContain('href="/auth/register"');
    expect(visitor).toContain('href="/auth/login"');
    expect(visitor).not.toContain('href="/home"');

    const member = page('en', true);
    const [corner] = member.match(/<nav.*?<\/nav>/)!;
    expect(corner).toMatch(/href="\/home"[^>]*>Open Workspace</);
    expect(member).not.toContain('href="/auth/');
});

it('has one h1', () => {
    expect(page('vi').match(/<h1/g)).toHaveLength(1);
});
