// @vitest-environment jsdom
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Markdown } from '@/components/markdown';

function render(text: string) {
    const box = document.createElement('div');
    box.innerHTML = renderToStaticMarkup(<Markdown>{text}</Markdown>);
    return box;
}

it('shows HTML as text', () => {
    const box = render(
        'Before\n\n<script>alert(1)</script>\n\nx <img src=x onerror=alert(1)> y\n\n<iframe src="https://e.test"></iframe>',
    );
    expect(box.querySelector('script, img, iframe')).toBeNull();
    expect(box.textContent).toContain('alert(1)');
    expect(box.textContent).toContain('<img src=x');
});

it('keeps only safe links', () => {
    for (const url of ['javascript:alert(1)', 'data:text/html,x', '//e.test'])
        expect(render(`[x](${url})`).querySelector('a[href]'), url).toBeNull();
    const link = render('[x](https://example.com)').querySelector('a')!;
    expect(link.getAttribute('href')).toBe('https://example.com');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer nofollow');
});

it('never loads a remote image', () => {
    const box = render('![chart](https://tracker.test/a.png)');
    expect(box.querySelector('img')).toBeNull();
    expect(box.innerHTML).not.toContain('tracker.test');
});

it('renders tables, bold text and comparisons', () => {
    const box = render('**bold** a < b\n\n| h |\n| - |\n| c |');
    expect(box.querySelector('strong')!.textContent).toBe('bold');
    expect(box.querySelector('td')!.textContent).toBe('c');
    expect(box.textContent).toContain('a < b');
});
