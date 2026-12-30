import type { Nodes, PhrasingContent, Table } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { gfmFromMarkdown } from 'mdast-util-gfm';
import { gfm } from 'micromark-extension-gfm';
import { memo, useMemo, type ReactNode } from 'react';
import {
    Linking,
    ScrollView,
    StyleSheet,
    // Inside other text only what differs is set. The rest comes from around it.
    Text as Inline,
    View,
} from 'react-native';
import { Text, type Variant } from '~/components/text';
import { colors, radius, space, type } from '~/theme';

/**
 * What an author wrote, with the same parser as on the site. HTML is shown as it was typed, and a
 * link opens in the browser.
 */
export const Markdown = memo(function Markdown({
    children,
    variant = 'body',
}: {
    children: string;
    variant?: Variant;
}) {
    const tree = useMemo(
        () =>
            fromMarkdown(children, {
                extensions: [gfm()],
                mdastExtensions: [gfmFromMarkdown()],
            }),
        [children],
    );
    return <View style={styles.blocks}>{blocks(tree.children, variant)}</View>;
});

const blocks = (nodes: Nodes[], variant: Variant) =>
    nodes.map((node, i) => <Block key={i} node={node} variant={variant} />);

function Block({
    node,
    variant,
}: {
    node: Nodes;
    variant: Variant;
}): ReactNode {
    switch (node.type) {
        case 'paragraph':
            return <Text variant={variant}>{inline(node.children)}</Text>;
        case 'heading':
            return <Text variant="h3">{inline(node.children)}</Text>;
        case 'blockquote':
            return (
                <View style={[styles.blocks, styles.quote]}>
                    {blocks(node.children, variant)}
                </View>
            );
        case 'list':
            return (
                <View style={styles.list}>
                    {node.children.map((item, i) => (
                        <View key={i} style={styles.item}>
                            <Text variant={variant}>
                                {node.ordered
                                    ? `${(node.start ?? 1) + i}.`
                                    : '•'}
                            </Text>
                            <View style={[styles.blocks, styles.rest]}>
                                {blocks(item.children, variant)}
                            </View>
                        </View>
                    ))}
                </View>
            );
        case 'table':
            return <Grid table={node} />;
        case 'thematicBreak':
            return <View style={styles.line} />;
        case 'code':
        case 'html':
            return <Text variant={variant}>{node.value}</Text>;
        default:
            return null;
    }
}

function Grid({ table }: { table: Table }) {
    return (
        <ScrollView horizontal style={styles.slider}>
            <View style={styles.table}>
                {table.children.map((row, i) => (
                    <View key={i} style={[styles.row, !i && styles.head]}>
                        {row.children.map((cell, j) => (
                            <View key={j} style={styles.cell}>
                                <Text variant={i ? 'body' : 'strong'}>
                                    {inline(cell.children)}
                                </Text>
                            </View>
                        ))}
                    </View>
                ))}
            </View>
        </ScrollView>
    );
}

const isSafe = (url: string) => /^(https?:|mailto:)/i.test(url);

function inline(nodes: PhrasingContent[]): ReactNode[] {
    return nodes.map((node, i) => {
        switch (node.type) {
            case 'text':
            case 'html':
            case 'inlineCode':
                return node.value;
            case 'break':
                return '\n';
            case 'strong':
                return (
                    <Inline key={i} style={styles.strong}>
                        {inline(node.children)}
                    </Inline>
                );
            case 'emphasis':
                return (
                    <Inline key={i} style={styles.em}>
                        {inline(node.children)}
                    </Inline>
                );
            case 'delete':
                return (
                    <Inline key={i} style={styles.struck}>
                        {inline(node.children)}
                    </Inline>
                );
            case 'link':
                return (
                    <Inline
                        key={i}
                        style={styles.link}
                        accessibilityRole="link"
                        onPress={() =>
                            isSafe(node.url) && void Linking.openURL(node.url)
                        }
                    >
                        {inline(node.children)}
                    </Inline>
                );
            // The files of a test come beside its text, never inside.
            case 'image':
                return node.alt;
            default:
                return null;
        }
    });
}

const styles = StyleSheet.create({
    blocks: { gap: space(3) },
    rest: { flex: 1 },
    quote: {
        paddingLeft: space(3),
        borderLeftWidth: 3,
        borderColor: colors.border,
    },
    list: { gap: space(2) },
    item: { flexDirection: 'row', gap: space(2) },
    line: { height: 1, backgroundColor: colors.border },
    slider: { flexGrow: 0 },
    table: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.sm,
        overflow: 'hidden',
    },
    row: { flexDirection: 'row', borderColor: colors.border },
    head: { backgroundColor: colors.muted },
    cell: {
        width: 128,
        padding: space(2.5),
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
    },
    strong: { fontFamily: type.strong.fontFamily },
    em: { fontStyle: 'italic' },
    struck: { textDecorationLine: 'line-through' },
    link: {
        color: colors.brandText,
        textDecorationLine: 'underline',
    },
});
