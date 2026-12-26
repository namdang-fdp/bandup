import type { JSONContent } from '@tiptap/core';
import type { RichNode } from './outline';

/** What each node keeps of the editor's attributes. The rest is about editing. */
const kept: Record<string, readonly string[]> = {
    heading: ['level'],
    orderedList: ['start'],
    callout: ['tone'],
    image: ['imageId', 'alt', 'caption'],
};
const maxColumns = 10;
const emptyCell = { type: 'tableCell' };

/** The address as Spring accepts it, or null: https on the web, or a page of this site. */
export function safeHref(typed: string): string | null {
    const text = typed.trim();
    if (/^[/\\]/.test(text))
        return /^\/(?!\/)[^\s\\<>"`]*$/.test(text) ? text : null;
    // "vstep.edu.vn" is meant as a page, "javascript:…" is not.
    const full = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
    try {
        const url = new URL(full);
        if (url.protocol === 'http:') url.protocol = 'https:';
        if (
            url.protocol !== 'https:' ||
            !url.hostname.includes('.') ||
            url.username ||
            url.password ||
            url.href.length > 2000
        )
            return null;
        return url.href.replace(/[<>"`]/g, encodeURIComponent);
    } catch {
        return null;
    }
}

/** The editor's document in the shape Spring checks: only known attributes, no empty ones. */
export function fromEditor(doc: JSONContent): RichNode {
    return clean(doc) ?? { type: 'doc' };
}

function clean(node: JSONContent): RichNode | null {
    if (node.type === 'text') return words(node);
    if (node.type === 'image' && !node.attrs?.imageId) return null;
    let content = (node.content ?? [])
        .map(clean)
        .filter((child) => child !== null);
    if (node.type === 'table') content = rectangle(node, content);
    const attrs = Object.fromEntries(
        (kept[node.type!] ?? [])
            .map((name) => [name, node.attrs?.[name]])
            .filter(([name, value]) => {
                if (value === null || value === undefined || value === '')
                    return false;
                return name !== 'start' || value !== 1;
            }),
    );
    return {
        type: node.type as RichNode['type'],
        ...(Object.keys(attrs).length && { attrs }),
        ...(content.length && { content }),
    };
}

function words(node: JSONContent): RichNode | null {
    // Pasted text may bring characters that no reader sees and Spring refuses.
    const text = (node.text ?? '')
        .replace(/[\u0000-\u0008\u000a-\u001f\u007f-\u009f]/g, '')
        .toWellFormed();
    if (!text) return null;
    const marks = (node.marks ?? []).flatMap<
        NonNullable<RichNode['marks']>[number]
    >(({ type, attrs }) => {
        if (type !== 'link') return [{ type: type as 'bold' | 'italic' }];
        const href = safeHref(String(attrs?.href ?? ''));
        return href ? [{ type: 'link', attrs: { href } }] : [];
    });
    return { type: 'text', text, ...(marks.length && { marks }) };
}

/** Pasted tables join cells. Here every row gets as many as the longest, up to ten. */
function rectangle(table: JSONContent, rows: RichNode[]): RichNode[] {
    const wide = rows.map((row, i) => ({
        ...row,
        content: (row.content ?? []).flatMap((cell, j) => {
            const span = Number(table.content?.[i].content?.[j].attrs?.colspan);
            return [
                cell,
                ...Array(Math.max(0, (span || 1) - 1)).fill(emptyCell),
            ];
        }),
    }));
    const columns = Math.min(
        maxColumns,
        Math.max(...wide.map(({ content }) => content.length)),
    );
    return wide.map((row) => ({
        ...row,
        content: Array.from(
            { length: columns },
            (_, i) => row.content[i] ?? emptyCell,
        ),
    }));
}

/** The editor wants a paragraph where Spring leaves out what is empty. */
export function toEditor(doc: RichNode): JSONContent {
    const needsText = ['doc', 'listItem', 'blockquote', 'callout'];
    const fill = (node: RichNode): JSONContent => ({
        ...node,
        content:
            node.content?.map(fill) ??
            (needsText.includes(node.type) || /^table[CH]/.test(node.type)
                ? [{ type: 'paragraph' }]
                : undefined),
    });
    return fill(doc);
}
