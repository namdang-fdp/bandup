import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Markdown } from '@/components/markdown';
import { hasGap, type TextMark } from '@/lib/exam/marked-text';
import { readPassage } from '@/lib/exam/passage-text';

const passage =
    '# The **old** pier\r\n\r\nA *“quiet”* town;\r\nno boats. <b>Rain</b>\n\n- one\n- two\n\n| a | b |\n|---|---|\n| c | d |\n';
const html = (marks?: TextMark[]) =>
    renderToStaticMarkup(<Markdown marks={marks}>{passage}</Markdown>);
const mark = (
    start: number,
    end: number,
    more: Partial<TextMark> = {},
): TextMark => ({ id: `m${start}`, start, end, className: 'one', ...more });
/** The letters of every element that has some mark. */
const marked = (page: string) =>
    [...page.matchAll(/<mark[^>]*>([^<]*)<\/mark>/g)].map(([, text]) => text);

it('draws the same page as ever without marks', () => {
    expect(html()).not.toMatch(/data-at|<mark/);
    expect(html([]).replace(/<\/?span[^>]*>/g, '')).toBe(
        html()
            .replaceAll('\r', '')
            .replace(/<\/?span[^>]*>/g, ''),
    );
});

it('tells of all letters where they are', () => {
    const { text } = readPassage(passage);
    const pieces = [
        ...html([mark(2, 30)]).matchAll(/data-at="(\d+)"[^>]*>([^<]*)</g),
    ];
    expect(pieces.length).toBeGreaterThan(8);
    for (const [, at, letters] of pieces) {
        const plain = letters
            .replaceAll('&lt;', '<')
            .replaceAll('&gt;', '>')
            .replaceAll('&quot;', '"');
        expect(text.slice(+at, +at + plain.length)).toBe(plain);
    }
});

it('marks across bold letters and paragraphs', () => {
    const { text } = readPassage(passage);
    const end = text.indexOf('town') + 4;
    const page = html([mark(text.indexOf('old'), end, { label: 'Vàng' })]);
    expect(marked(page)).toEqual(['old', ' pier', 'A ', '“quiet”', ' town']);
    // One stop for the keyboard, however many pieces there are.
    expect(page.match(/tabindex="0"/gi)).toHaveLength(1);
    expect(page).toContain('aria-description="Vàng"');
});

it('adds no background that would win over the colour of a mark', () => {
    const page = html([mark(4, 7, { className: 'bg-mark-yellow' })]);
    expect(page).toMatch(/<mark[^>]* class="bg-mark-yellow"/);
});

it('lets marks overlap', () => {
    const page = html([
        mark(0, 7, { className: 'one' }),
        mark(4, 12, { className: 'two', endClass: 'end' }),
    ]);
    expect(marked(page)).toEqual(['The ', 'old', ' pier']);
    expect(page).toMatch(/class="[^"]*one two"[^>]*>old</);
    expect(page).toMatch(/class="[^"]*two end"[^>]*> pier</);
});

it('shows HTML inside a mark as text', () => {
    const { text } = readPassage(passage);
    const at = text.indexOf('<b>');
    expect(marked(html([mark(at, at + 7)])).join('')).toBe('&lt;b&gt;Rain');
});

it.each([
    ['The boat left at ____.', true],
    ['The boat left at ___', true],
    ['The boat left at \\_\\_\\_\\_ sharp.', true],
    ['**The** boat **left at ________** sharp.', true],
    ['The boat left at __.', false],
    ['From ____ to ____.', false],
    ['The boat left.', false],
    ['The boat\n\n____\n\nleft.', false],
])('finds the one blank of "%s": %s', (text, expected) => {
    expect(hasGap(text)).toBe(expected);
    if (expected)
        expect(
            renderToStaticMarkup(<Markdown gap={<input />}>{text}</Markdown>),
        ).toMatch(/at (<\/?\w+>)?<input\/>/);
});
