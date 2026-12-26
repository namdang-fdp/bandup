import type { components } from '@/lib/api/schema';

export type RichNode = components['schemas']['RichNodeResponse'];
export type Heading = { id: string; text: string; level: number };

/** Id of the text of an article on its page. */
export const articleId = 'article';

export const textOf = (node: RichNode): string =>
    node.text ?? (node.content ?? []).map(textOf).join('');

/** "Phần Nói" becomes "phan-noi", like the address of an article. */
const slugOf = (text: string) =>
    text
        .normalize('NFD')
        .replace(/\p{M}+/gu, '')
        .replace(/đ/gi, 'd')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

/** Ids of the headings of a text, in their order. Two with the same words get different ones. */
export function headingsOf(doc: RichNode): Heading[] {
    const taken = new Set<string>();
    return (doc.content ?? [])
        .filter((node) => node.type === 'heading' && textOf(node).trim())
        .map((node) => {
            const text = textOf(node).trim();
            // The prefix keeps them apart from ids of the page itself.
            const base = `muc-${slugOf(text) || 'x'}`;
            let id = base;
            for (let i = 2; taken.has(id); i++) id = `${base}-${i}`;
            taken.add(id);
            return { id, text, level: node.attrs?.level ?? 2 };
        });
}
