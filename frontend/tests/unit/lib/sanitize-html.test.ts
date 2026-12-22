// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { sanitizeHtml } from '@/lib/sanitize-html';

it.each([
    ['script', '<script>alert(1)</script>', ''],
    ['event handler', '<img src="x" onerror="alert(1)">', '<img src="x">'],
    ['script link', '<a href="javascript:alert(1)">x</a>', '<a>x</a>'],
    [
        'svg and iframe',
        '<svg onload="alert(1)"></svg><iframe src="//e.test"></iframe>',
        '',
    ],
    ['form', '<form action="//e.test">a<input name="p"></form>', 'a'],
    [
        'page overlay',
        '<a class="fixed inset-0" id="x" data-x="1" href="https://e.test">x</a>',
        '<a href="https://e.test">x</a>',
    ],
    [
        'layout style',
        '<p style="position:fixed;color:red">x</p>',
        '<p style="color: red">x</p>',
    ],
    ['background colour', '<p style="background-color:red">x</p>', '<p>x</p>'],
    ['remote style value', '<p style="color:url(//e.test)">x</p>', '<p>x</p>'],
])('removes %s', (_name, html, expected) => {
    expect(sanitizeHtml(html)).toBe(expected);
});

it.each([
    '<h2>Title</h2><p><strong>a</strong> <em>b</em> <u>c</u> <s>d</s></p>',
    '<ol start="3"><li>x</li></ol>',
    '<ol type="A"><li value="3">x</li></ol>',
    '<span style="color: var(--mt-accent-bold-blue)">x</span>',
    '<span style="color: hsl(var(--foreground))">x</span>',
    '<table><tbody><tr><td colspan="2">1</td></tr></tbody></table>',
    '<img src="data:image/png;base64,AAAA" alt="a">',
    '<a target="_blank" rel="noopener" href="https://e.test">x</a>',
    '<pre><code>x</code></pre>',
])('keeps %s', (html) => {
    const parse = (value: string) => {
        const div = document.createElement('div');
        div.innerHTML = value;
        return div;
    };
    expect(parse(sanitizeHtml(html)).isEqualNode(parse(html))).toBe(true);
});
