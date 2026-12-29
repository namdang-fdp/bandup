import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/** What is needed of the tree that react-markdown hands to its plugins. */
export type HastNode = {
    type: string;
    tagName?: string;
    value?: string;
    properties?: Record<string, unknown>;
    /** Missing on what a plugin made, which may still be text of the author. */
    position?: unknown;
    children?: HastNode[];
};

/** Some letters of the page and where they are in the text of the passage. */
export type Leaf = { node: HastNode; parent: HastNode; start: number };

/** From `start` up to and without `end`. */
export type Span = { start: number; end: number };

const inline = new Set(
    'a br code del em img input mark span strong sup'.split(' '),
);

const boxes = new Set('blockquote li ol table tbody thead tr ul'.split(' '));

/** Added by the converter: between two blocks, behind a line break and behind a tick. */
const isGap = (node: HastNode, parent: HastNode, before?: HastNode) =>
    !node.position &&
    /^[\n ]$/.test(node.value ?? '') &&
    (parent.type === 'root' ||
        boxes.has(parent.tagName ?? '') ||
        ['br', 'input'].includes(before?.tagName ?? ''));

/**
 * The letters of a passage without its Markdown. Places in a passage are counted in this text.
 *
 * PassagePolicy (Java) does the same on the server. passage-texts.json is tested on both sides, so
 * the two cannot drift apart. A change to these rules moves every highlight that is stored.
 */
export function readTree(root: HastNode) {
    let text = '';
    const blocks: Span[] = [];
    const leaves: Leaf[] = [];
    let start = -1;

    function append(value: string) {
        if (!value) return;
        if (start < 0) {
            // Paragraphs, titles and cells do not touch.
            if (text) text += '\n';
            start = text.length;
        }
        text += value;
    }
    function close() {
        if (start >= 0) blocks.push({ start, end: text.length });
        start = -1;
    }
    function visit(node: HastNode, parent: HastNode, before?: HastNode) {
        const { type, tagName = '', value = '' } = node;
        if (type === 'text' || type === 'raw') {
            if (isGap(node, parent, before)) return;
            // HTML is shown as it was written. Between paragraphs it is one of its own.
            const apart =
                type === 'raw' &&
                (parent.type === 'root' || parent.tagName === 'blockquote');
            if (apart) close();
            append(value);
            if (value)
                leaves.push({
                    node,
                    parent,
                    start: text.length - value.length,
                });
            if (apart) close();
            return;
        }
        // Notes at the end of the page, and the numbers that lead there.
        const { dataFootnotes, dataFootnoteRef } = node.properties ?? {};
        if (dataFootnotes || dataFootnoteRef) return;
        if (tagName === 'br') return append('\n');
        const apart = type === 'element' && !inline.has(tagName);
        if (apart) close();
        node.children?.forEach((child, i, all) =>
            visit(child, node, all[i - 1]),
        );
        if (apart) close();
    }
    visit(root, root);
    close();
    return { text, blocks, leaves };
}

/** The parser keeps the line ends of Windows inside a paragraph. The server does not. */
export const plainLines = (markdown: string) =>
    markdown.replace(/\r\n?/g, '\n');

export function readPassage(markdown: string) {
    let read = { text: '', blocks: [] as Span[] };
    // The function itself, so that text and page come from the very same parser.
    ReactMarkdown({
        children: plainLines(markdown),
        remarkPlugins: [remarkGfm],
        rehypePlugins: [
            () => (tree: HastNode) => {
                const { text, blocks } = readTree(tree);
                read = { text, blocks };
            },
        ],
    });
    return read;
}
