package com.bandup.modules.practice.policy;

import org.commonmark.ext.footnotes.FootnoteDefinition;
import org.commonmark.ext.footnotes.FootnotesExtension;
import org.commonmark.ext.gfm.strikethrough.StrikethroughExtension;
import org.commonmark.ext.gfm.tables.TableCell;
import org.commonmark.ext.gfm.tables.TablesExtension;
import org.commonmark.ext.task.list.items.TaskListItemsExtension;
import org.commonmark.node.Block;
import org.commonmark.node.Code;
import org.commonmark.node.FencedCodeBlock;
import org.commonmark.node.HardLineBreak;
import org.commonmark.node.HtmlBlock;
import org.commonmark.node.HtmlInline;
import org.commonmark.node.Image;
import org.commonmark.node.IndentedCodeBlock;
import org.commonmark.node.Node;
import org.commonmark.node.SoftLineBreak;
import org.commonmark.node.Text;
import org.commonmark.parser.Parser;

import java.util.ArrayList;
import java.util.List;

/**
 * The letters of a passage without its Markdown. Places in a passage are counted in this text, in
 * UTF-16 units.
 *
 * <p>passage-text.ts does the same in the browser. passage-texts.json is tested on both sides, so
 * the two cannot drift apart. A change to these rules moves every highlight that is stored.
 */
public final class PassagePolicy {
    private static final int MAX_DEPTH = 40;
    private static final Parser PARSER =
            Parser.builder()
                    .extensions(
                            List.of(
                                    TablesExtension.create(),
                                    // One tilde is enough in the browser too.
                                    StrikethroughExtension.create(),
                                    TaskListItemsExtension.create(),
                                    FootnotesExtension.create()))
                    .maxOpenBlockParsers(MAX_DEPTH)
                    .build();

    /** From {@code start} up to and without {@code end}. */
    public record Span(int start, int end) {}

    /** The paragraphs, titles and cells do not touch: one line break stands between them. */
    public record Passage(String text, List<Span> blocks) {}

    private final StringBuilder text = new StringBuilder();
    private final List<Span> blocks = new ArrayList<>();
    private int blockStart = -1;

    private PassagePolicy() {}

    public static Passage read(String markdown) {
        var reader = new PassagePolicy();
        reader.visit(PARSER.parse(markdown));
        reader.close();
        return new Passage(reader.text.toString(), List.copyOf(reader.blocks));
    }

    private void visit(Node node) {
        switch (node) {
            case Text one -> append(one.getLiteral());
            case Code one -> append(one.getLiteral());
            case HtmlInline one -> append(one.getLiteral());
            case HardLineBreak _ -> append("\n");
            case SoftLineBreak _ -> {
                if (node.getPrevious() instanceof Text) trimEnd();
                append("\n");
            }
            case FencedCodeBlock one -> block(one.getLiteral());
            case IndentedCodeBlock one -> block(one.getLiteral());
            case HtmlBlock one -> block(one.getLiteral());
            // A picture is not text, and notes at the end of the page are numbered by the browser.
            case Image _, FootnoteDefinition _ -> {}
            default -> {
                boolean apart = node instanceof Block || node instanceof TableCell;
                if (apart) close();
                for (var child = node.getFirstChild(); child != null; child = child.getNext())
                    visit(child);
                if (apart) close();
            }
        }
    }

    /** The browser keeps no gap at the end of a line. */
    private void trimEnd() {
        if (blockStart < 0) return;
        int end = text.length();
        while (end > blockStart && " \t".indexOf(text.charAt(end - 1)) >= 0) end--;
        text.setLength(end);
    }

    private void block(String literal) {
        close();
        append(literal);
        close();
    }

    private void append(String literal) {
        if (literal.isEmpty()) return;
        if (blockStart < 0) {
            if (!text.isEmpty()) text.append('\n');
            blockStart = text.length();
        }
        text.append(literal);
    }

    private void close() {
        if (blockStart >= 0) blocks.add(new Span(blockStart, text.length()));
        blockStart = -1;
    }
}
