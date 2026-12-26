import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { JsonLd } from '@/features/blog/components/json-ld';
import { RichText } from '@/features/blog/components/rich-text';
import { headingsOf, type RichNode } from '@/features/blog/utils/outline';

const text = (words: string, marks?: unknown) => ({
    type: 'text',
    text: words,
    marks,
});
const paragraph = (...content: unknown[]) => ({ type: 'paragraph', content });
const doc = (...content: unknown[]) =>
    ({ type: 'doc', content }) as unknown as RichNode;
const picture = {
    id: 'p1',
    url: '/api/v1/blog/images/p1',
    width: 800,
    height: 600,
};
const html = (content: RichNode) =>
    renderToStaticMarkup(<RichText content={content} pictures={[picture]} />);
const link = (href: string) =>
    paragraph(text('bấm', [{ type: 'link', attrs: { href } }]));

it('draws every block without a script', () => {
    const page = html(
        doc(
            { type: 'heading', attrs: { level: 2 }, content: [text('Một')] },
            paragraph(text('đậm', [{ type: 'bold' }, { type: 'italic' }]), {
                type: 'hardBreak',
            }),
            {
                type: 'orderedList',
                attrs: { start: 3 },
                content: [
                    { type: 'listItem', content: [paragraph(text('ba'))] },
                ],
            },
            { type: 'blockquote', content: [paragraph(text('trích'))] },
            {
                type: 'callout',
                attrs: { tone: 'TIP' },
                content: [paragraph(text('mẹo'))],
            },
            {
                type: 'image',
                attrs: { imageId: 'p1', alt: 'Bảng', caption: 'Điểm' },
            },
            {
                type: 'table',
                content: [
                    {
                        type: 'tableRow',
                        content: [
                            {
                                type: 'tableHeader',
                                content: [paragraph(text('Bậc'))],
                            },
                        ],
                    },
                ],
            },
            { type: 'horizontalRule' },
        ),
    );
    for (const part of [
        '<h2 id="muc-mot"',
        '<strong><em>đậm</em></strong><br/>',
        '<ol start="3"><li><p>ba</p></li></ol>',
        '<blockquote><p>trích</p></blockquote>',
        '<aside',
        'src="/api/v1/blog/images/p1" width="800" height="600" alt="Bảng"',
        'Điểm</figcaption>',
        '<th><p>Bậc</p></th>',
        '<hr/>',
    ])
        expect(page).toContain(part);
});

it('never turns text into markup', () => {
    const page = html(
        doc(
            paragraph(text('<img src=x onerror=alert(1)>')),
            { type: 'script', content: [text('alert(1)')] },
            { type: 'iframe', attrs: { src: 'https://evil.test' } },
            paragraph(text('chữ', [{ type: 'style', attrs: { x: 1 } }])),
            { type: 'image', attrs: { imageId: 'https://evil.test/x.png' } },
        ),
    );
    expect(page).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(page).toContain('<p>chữ</p>');
    expect(page).not.toMatch(/<script|<iframe|<img|evil|style=/);
});

it.each([
    'javascript:alert(1)',
    'JAVASCRIPT:alert(1)',
    'data:text/html,x',
    'http://plain.test',
    '//evil.test',
    '/\\evil.test',
    '',
])('draws no link to %s', (href) => {
    expect(html(doc(link(href)))).toContain('<p>bấm</p>');
});

it('opens other sites apart and gives them no weight', () => {
    expect(html(doc(link('https://a.test/x')))).toContain(
        'href="https://a.test/x" target="_blank" rel="nofollow ugc noopener noreferrer"',
    );
    const own = html(doc(link('/practice')));
    expect(own).toContain('href="/practice"');
    expect(own).not.toContain('_blank');
});

it('names headings, also when two are alike', () => {
    const heading = (words: string, level = 2) => ({
        type: 'heading',
        attrs: { level },
        content: words ? [text(words)] : undefined,
    });
    const content = doc(
        heading('Đề thi'),
        heading(''),
        heading('Đề thi', 3),
        heading('!!!'),
    );
    expect(headingsOf(content).map(({ id }) => id)).toEqual([
        'muc-de-thi',
        'muc-de-thi-2',
        'muc-x',
    ]);
    // The page uses the same ids.
    for (const { id } of headingsOf(content))
        expect(html(content)).toContain(`id="${id}"`);
});

it('cannot be ended by what is in it', () => {
    const page = renderToStaticMarkup(
        <JsonLd
            data={{ headline: '</script><script>alert(1)</script> "x"' }}
        />,
    );
    expect(page.match(/<\/script>/g)).toHaveLength(1);
    const inside = page.slice(page.indexOf('>') + 1, page.lastIndexOf('<'));
    expect(JSON.parse(inside)).toEqual({
        '@context': 'https://schema.org',
        headline: '</script><script>alert(1)</script> "x"',
    });
});
