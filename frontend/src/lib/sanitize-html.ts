import DOMPurify from 'dompurify';

const ALLOWED_TAGS = [
    ...['p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'div', 'span'],
    ...['strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup', 'mark'],
    ...['ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'a'],
    ...['img', 'figure', 'figcaption', 'table', 'caption', 'colgroup', 'col'],
    ...['thead', 'tbody', 'tfoot', 'tr', 'th', 'td'],
];

// No class or id: Tailwind classes alone can cover the page with a fake link.
const ALLOWED_ATTR = [
    ...['href', 'target', 'rel', 'src', 'alt', 'title', 'width', 'height'],
    ...['colspan', 'rowspan', 'start', 'type', 'value', 'style'],
];

const SAFE_COLOR =
    /^(#[0-9a-f]{3,8}|[a-z]+|(rgb|hsl)a?\([\d\s.,%/]+\)|var\(--[\w-]+\)|hsl\(var\(--[\w-]+\)\))$/i;

if (DOMPurify.isSupported) {
    DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
        if (data.attrName !== 'style') return;
        const color = /(?:^|;)\s*color\s*:([^;]+)/i
            .exec(data.attrValue)?.[1]
            .trim();
        if (color && SAFE_COLOR.test(color)) data.attrValue = `color: ${color}`;
        else data.keepAttr = false;
    });
}

/** Without a DOM nothing can be sanitized, so the result is empty. */
export function sanitizeHtml(html: string): string {
    if (!DOMPurify.isSupported) return '';
    return DOMPurify.sanitize(html, {
        ALLOWED_TAGS,
        ALLOWED_ATTR,
        ALLOW_DATA_ATTR: false,
        ALLOW_ARIA_ATTR: false,
    });
}
