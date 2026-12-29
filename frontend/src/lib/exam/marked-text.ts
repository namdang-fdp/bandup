import {
    readPassage,
    readTree,
    type HastNode,
    type Span,
} from './passage-text';

/** Something to show on the letters from `start` up to `end`. */
export type TextMark = Span & {
    id: string;
    className: string;
    /** Behind its last letter. */
    endClass?: string;
    /** What it is, for who cannot see it. Makes it a button. */
    label?: string;
    /** Can be given the focus, though not with the keyboard. */
    target?: boolean;
};

const textNode = (value: string): HastNode => ({ type: 'text', value });

/** Puts other nodes in the place of some text, which may have been HTML. */
function replace(parent: HastNode, node: HastNode, others: HastNode[]) {
    parent.children!.splice(parent.children!.indexOf(node), 1, ...others);
}

/**
 * For react-markdown: wraps the letters of every mark, and tells of all letters where they are in
 * the text of the passage. Works on the tree, so the page stays the work of React alone.
 */
export const markText = (marks: TextMark[]) => (tree: HastNode) => {
    const cuts = [...new Set(marks.flatMap(({ start, end }) => [start, end]))];
    cuts.sort((a, b) => a - b);
    const seen = new Set<string>();
    for (const { node, parent, start } of readTree(tree).leaves) {
        const value = node.value!;
        const end = start + value.length;
        const inside = cuts.filter((cut) => cut > start && cut < end);
        const edges = [start, ...inside, end];
        const pieces = edges.slice(1).map((to, i): HastNode => {
            const from = edges[i];
            const on = marks.filter(
                (mark) => mark.start < to && mark.end > from,
            );
            const properties: HastNode['properties'] = { 'data-at': from };
            const children = [textNode(value.slice(from - start, to - start))];
            if (!on.length)
                return {
                    type: 'element',
                    tagName: 'span',
                    properties,
                    children,
                };
            const first = on.filter(({ id }) => !seen.has(id));
            first.forEach(({ id }) => seen.add(id));
            const named = first.filter(({ label }) => label);
            properties['data-mark'] = on.map(({ id }) => id).join(' ');
            properties.className = [
                'bg-transparent text-inherit',
                ...on.map(({ className }) => className),
                ...on.map((mark) => (mark.end <= to && mark.endClass) || ''),
            ].filter(Boolean);
            if (named.length)
                Object.assign(properties, {
                    role: 'button',
                    tabIndex: 0,
                    'aria-description': named
                        .map(({ label }) => label)
                        .join(', '),
                });
            else if (first.some(({ target }) => target))
                properties.tabIndex = -1;
            return { type: 'element', tagName: 'mark', properties, children };
        });
        replace(parent, node, pieces);
    }
};

const blank = /_{3,}/g;
const blanksIn = (text: string) => text.match(blank)?.length ?? 0;

/** Whether the text has exactly one place to fill in, drawn as three or more underscores. */
export const hasGap = (markdown: string) =>
    blanksIn(markdown.replaceAll('\\', '')) === 1 &&
    blanksIn(readPassage(markdown).text) === 1;

/** For react-markdown: an element called `x-gap` instead of the underscores. */
export const openGap = () => (tree: HastNode) => {
    for (const { node, parent } of readTree(tree).leaves) {
        const [before, after] = node.value!.split(blank);
        if (after === undefined) continue;
        replace(parent, node, [
            textNode(before),
            { type: 'element', tagName: 'x-gap', properties: {}, children: [] },
            textNode(after),
        ]);
    }
};
