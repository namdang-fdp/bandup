package com.bandup.modules.community.policy;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.community.entity.RichNode;

import org.commonmark.ext.gfm.tables.TableBlock;
import org.commonmark.ext.gfm.tables.TableBody;
import org.commonmark.ext.gfm.tables.TableCell;
import org.commonmark.ext.gfm.tables.TableHead;
import org.commonmark.ext.gfm.tables.TableRow;
import org.commonmark.ext.gfm.tables.TablesExtension;
import org.commonmark.node.BlockQuote;
import org.commonmark.node.BulletList;
import org.commonmark.node.Emphasis;
import org.commonmark.node.HardLineBreak;
import org.commonmark.node.Heading;
import org.commonmark.node.Link;
import org.commonmark.node.LinkReferenceDefinition;
import org.commonmark.node.ListItem;
import org.commonmark.node.Node;
import org.commonmark.node.OrderedList;
import org.commonmark.node.Paragraph;
import org.commonmark.node.SoftLineBreak;
import org.commonmark.node.StrongEmphasis;
import org.commonmark.node.Text;
import org.commonmark.node.ThematicBreak;
import org.commonmark.parser.IncludeSourceSpans;
import org.commonmark.parser.Parser;

import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Turns Markdown into the tree of an article. {@link RichTextPolicy} then decides, as for the
 * editor, so nothing gets around it. What an article cannot hold is refused with its line and never
 * left out in silence, except the address of a link that nothing refers to.
 */
public final class MarkdownPolicy {
    private static final JsonNodeFactory JSON = JsonNodeFactory.instance;
    private static final int MAX_DEPTH = 40;
    private static final Pattern FIRST_BLOCK = Pattern.compile("content\\.doc\\[(\\d+)].*");
    private static final Parser PARSER =
            Parser.builder()
                    .extensions(List.of(TablesExtension.create()))
                    .includeSourceSpans(IncludeSourceSpans.BLOCKS)
                    .maxOpenBlockParsers(MAX_DEPTH)
                    .build();

    /** The line, counted from 1, and what is wrong there. */
    public static final class RefusedMarkdown extends Exception {
        private RefusedMarkdown(int line, String reason) {
            super("line " + line + ": " + reason, null, false, false);
        }
    }

    private MarkdownPolicy() {}

    public static RichNode read(String markdown) throws RefusedMarkdown {
        Node document;
        try {
            document = PARSER.parse(markdown);
        } catch (StackOverflowError e) {
            // The parser joins the text inside emphasis with one call for each level.
            throw new RefusedMarkdown(1, "DEPTH");
        }
        var source = markdown.split("\\R", -1);
        var doc = JSON.objectNode().put("type", "doc");
        var blocks = doc.putArray("content");
        var lines = new ArrayList<Integer>();
        for (var block = document.getFirstChild(); block != null; block = block.getNext()) {
            if (block instanceof LinkReferenceDefinition) continue;
            lines.add(line(block));
            blocks.add(block(block, 0, source));
        }
        try {
            return RichTextPolicy.read(doc);
        } catch (ApiException e) {
            var details = (Map<?, ?>) e.details();
            var place = FIRST_BLOCK.matcher(details.get("path").toString());
            int line = place.matches() ? lines.get(Integer.parseInt(place.group(1))) : 1;
            throw new RefusedMarkdown(line, details.get("reason").toString());
        }
    }

    private static ObjectNode block(Node node, int depth, String[] source) throws RefusedMarkdown {
        if (depth > MAX_DEPTH) throw new RefusedMarkdown(line(node), "DEPTH");
        return switch (node) {
            case Paragraph paragraph -> inline("paragraph", paragraph);
            case Heading heading -> {
                if (heading.getLevel() < 2 || heading.getLevel() > 4)
                    throw new RefusedMarkdown(line(node), "headings go from ## to ####");
                var block = inline("heading", heading);
                block.putObject("attrs").put("level", heading.getLevel());
                yield block;
            }
            case BulletList list -> blocks("bulletList", list, depth, source);
            case OrderedList list -> {
                var block = blocks("orderedList", list, depth, source);
                Integer start = list.getMarkerStartNumber();
                if (start != null && start != 1) block.putObject("attrs").put("start", start);
                yield block;
            }
            case ListItem item -> blocks("listItem", item, depth, source);
            case BlockQuote quote -> blocks("blockquote", quote, depth, source);
            case ThematicBreak line -> JSON.objectNode().put("type", "horizontalRule");
            case TableBlock table -> table(table, source);
            default -> throw new RefusedMarkdown(line(node), name(node) + " is not possible here");
        };
    }

    private static ObjectNode blocks(String type, Node parent, int depth, String[] source)
            throws RefusedMarkdown {
        var block = JSON.objectNode().put("type", type);
        var content = block.putArray("content");
        for (var child = parent.getFirstChild(); child != null; child = child.getNext())
            if (!(child instanceof LinkReferenceDefinition))
                content.add(block(child, depth + 1, source));
        return block;
    }

    private static ObjectNode table(TableBlock table, String[] source) throws RefusedMarkdown {
        var block = JSON.objectNode().put("type", "table");
        var rows = block.putArray("content");
        for (var part = table.getFirstChild(); part != null; part = part.getNext()) {
            if (!(part instanceof TableHead || part instanceof TableBody)) continue;
            for (var row = part.getFirstChild(); row instanceof TableRow; row = row.getNext()) {
                requireAllCells(row, source);
                var cells = rows.addObject().put("type", "tableRow").putArray("content");
                for (var cell = row.getFirstChild(); cell != null; cell = cell.getNext())
                    cells.addObject()
                            .put(
                                    "type",
                                    ((TableCell) cell).isHeader() ? "tableHeader" : "tableCell")
                            .putArray("content")
                            .add(inline("paragraph", cell));
            }
        }
        return block;
    }

    /** The parser cuts a row where the header ends, so only the source still has the rest. */
    private static void requireAllCells(Node row, String[] source) throws RefusedMarkdown {
        int kept = 0;
        for (var cell = row.getFirstChild(); cell != null; cell = cell.getNext()) kept++;
        var span = row.getSourceSpans().getFirst();
        var written =
                source[span.getLineIndex()]
                        .substring(span.getColumnIndex())
                        .strip()
                        .replace("\\|", "")
                        .replaceFirst("^\\|", "")
                        .replaceFirst("\\|$", "");
        if (written.chars().filter(sign -> sign == '|').count() >= kept)
            throw new RefusedMarkdown(line(row), "this row has more cells than the header");
    }

    private static ObjectNode inline(String type, Node parent) throws RefusedMarkdown {
        var block = JSON.objectNode().put("type", type);
        inline(parent, new LinkedHashMap<>(), block.putArray("content"), line(parent), 0);
        return block;
    }

    /**
     * @param marks what is around the text: the name of each mark, and where a link leads
     */
    private static void inline(
            Node parent, Map<String, String> marks, ArrayNode content, int line, int depth)
            throws RefusedMarkdown {
        if (depth > MAX_DEPTH) throw new RefusedMarkdown(line, "DEPTH");
        for (var node = parent.getFirstChild(); node != null; node = node.getNext())
            switch (node) {
                case Text text -> text(text.getLiteral(), marks, content);
                case SoftLineBreak end -> text(" ", marks, content);
                case HardLineBreak end -> content.addObject().put("type", "hardBreak");
                case StrongEmphasis bold ->
                        inline(bold, with(marks, "bold", ""), content, line, depth + 1);
                case Emphasis italic ->
                        inline(italic, with(marks, "italic", ""), content, line, depth + 1);
                case Link link -> {
                    if (link.getTitle() != null)
                        throw new RefusedMarkdown(line, "links have no titles here");
                    if (link.getFirstChild() == null)
                        throw new RefusedMarkdown(line, "a link without text");
                    inline(
                            link,
                            with(marks, "link", link.getDestination()),
                            content,
                            line,
                            depth + 1);
                }
                default -> throw new RefusedMarkdown(line, name(node) + " is not possible here");
            }
    }

    private static Map<String, String> with(Map<String, String> marks, String mark, String value) {
        var more = new LinkedHashMap<>(marks);
        more.put(mark, value);
        return more;
    }

    private static void text(String words, Map<String, String> marks, ArrayNode content) {
        if (words.isEmpty()) return;
        var node = content.addObject().put("type", "text").put("text", words);
        if (marks.isEmpty()) return;
        var list = node.putArray("marks");
        marks.forEach((mark, value) -> {
            var one = list.addObject().put("type", mark);
            if (mark.equals("link")) one.putObject("attrs").put("href", value);
        });
    }

    /** Such as "HtmlBlock" or "FencedCodeBlock". */
    private static String name(Node node) {
        return node.getClass().getSimpleName();
    }

    private static int line(Node node) {
        for (var place = node; place != null; place = place.getParent())
            if (!place.getSourceSpans().isEmpty())
                return place.getSourceSpans().getFirst().getLineIndex() + 1;
        return 1;
    }
}
