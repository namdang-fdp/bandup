import { expect, it } from 'vitest';
import { fromEditor, safeHref, toEditor } from '@/features/blog/utils/doc';
import type { RichNode } from '@/features/blog/utils/outline';

const paragraph = { type: 'paragraph' };

it.each([
    ['https://ulis.vnu.edu.vn/đề', 'https://ulis.vnu.edu.vn/%C4%91%E1%BB%81'],
    ['vstep.edu.vn', 'https://vstep.edu.vn/'],
    ['http://vstep.edu.vn/a', 'https://vstep.edu.vn/a'],
    [' /practice?x=1 ', '/practice?x=1'],
    ['javascript:alert(1)', null],
    ['data:text/html,x', null],
    ['//evil.test', null],
    ['/\\evil.test', null],
    ['https://user:pw@evil.test', null],
    ['practice', null],
    ['', null],
])('takes %s as %s', (typed, href) => expect(safeHref(typed)).toBe(href));

it('sends only what Spring knows', () => {
    expect(
        fromEditor({
            type: 'doc',
            content: [
                { type: 'paragraph', attrs: { textAlign: 'center' } },
                { type: 'heading', attrs: { level: 3, id: 'x' } },
                { type: 'orderedList', attrs: { start: 1, type: null } },
                { type: 'image', attrs: { imageId: null } },
                {
                    type: 'image',
                    attrs: { imageId: 'p1', alt: '', caption: 'Điểm' },
                },
                {
                    type: 'paragraph',
                    content: [
                        {
                            type: 'text',
                            text: 'a\u0000b\ud800',
                            marks: [
                                { type: 'bold' },
                                {
                                    type: 'link',
                                    attrs: {
                                        href: 'https://a.test/',
                                        target: '_blank',
                                        rel: 'x',
                                    },
                                },
                            ],
                        },
                        {
                            type: 'text',
                            text: 'c',
                            marks: [
                                {
                                    type: 'link',
                                    attrs: { href: 'javascript:alert(1)' },
                                },
                            ],
                        },
                    ],
                },
            ],
        }),
    ).toEqual({
        type: 'doc',
        content: [
            paragraph,
            { type: 'heading', attrs: { level: 3 } },
            { type: 'orderedList' },
            { type: 'image', attrs: { imageId: 'p1', caption: 'Điểm' } },
            {
                type: 'paragraph',
                content: [
                    {
                        type: 'text',
                        text: 'ab\ufffd',
                        marks: [
                            { type: 'bold' },
                            {
                                type: 'link',
                                attrs: { href: 'https://a.test/' },
                            },
                        ],
                    },
                    { type: 'text', text: 'c' },
                ],
            },
        ],
    });
});

it('gives every row of a pasted table the same number of cells', () => {
    const cell = (colspan = 1) => ({
        type: 'tableCell',
        attrs: { colspan, rowspan: 1, colwidth: null },
        content: [paragraph],
    });
    const table = fromEditor({
        type: 'doc',
        content: [
            {
                type: 'table',
                content: [
                    { type: 'tableRow', content: [cell(2), cell()] },
                    { type: 'tableRow', content: [cell()] },
                    { type: 'tableRow', content: Array(12).fill(cell()) },
                ],
            },
        ],
    }).content![0];
    expect(table.content!.map((row) => row.content!.length)).toEqual([
        10, 10, 10,
    ]);
    expect(JSON.stringify(table)).not.toContain('attrs');
});

it('comes back from the editor as it was', () => {
    const stored: RichNode = {
        type: 'doc',
        content: [
            { type: 'bulletList', content: [{ type: 'listItem' }] },
            { type: 'callout', attrs: { tone: 'NOTE' } },
            { type: 'horizontalRule' },
        ],
    };
    expect(toEditor(stored).content![0].content![0].content).toEqual([
        paragraph,
    ]);
    expect(fromEditor(toEditor({ type: 'doc' }))).toEqual({
        type: 'doc',
        content: [paragraph],
    });
    expect(toEditor(stored).content![2].content).toBeUndefined();
});
