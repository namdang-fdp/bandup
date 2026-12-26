package com.bandup.modules.community.policy;

import com.bandup.common.exception.ApiException;
import com.bandup.modules.community.entity.RichNode;
import com.bandup.modules.community.enumType.CalloutTone;
import com.bandup.modules.community.exception.CommunityError;

import tools.jackson.databind.JsonNode;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * What an article may consist of. Reads the raw tree of the request and refuses it as a whole when
 * it holds anything else: a block, mark or attribute that is not named here never reaches the
 * database. The page that draws articles knows the same names.
 */
public final class RichTextPolicy {
    private static final int MAX_DEPTH = 12;
    private static final int MAX_NODES = 4_000;
    private static final int MAX_CHARACTERS = 60_000;
    private static final int MAX_LINKS = 30;
    private static final int MAX_IMAGES = 30;
    private static final int MAX_HREF = 2_000;
    private static final int MAX_CAPTION = 300;
    private static final int MAX_COLUMNS = 10;
    private static final int EXCERPT = 180;
    private static final int WORDS_PER_MINUTE = 200;

    private static final Set<String> TEXT = Set.of("text");
    private static final Set<String> LINE = Set.of("text", "hardBreak");
    private static final Set<String> FLOW = Set.of("paragraph", "bulletList", "orderedList");
    private static final Set<String> BLOCKS =
            Set.of(
                    "paragraph",
                    "heading",
                    "bulletList",
                    "orderedList",
                    "blockquote",
                    "callout",
                    "image",
                    "table",
                    "horizontalRule");

    /** What each block may hold. A name that is missing here is refused. */
    private static final Map<String, Set<String>> CHILDREN =
            Map.ofEntries(
                    Map.entry("doc", BLOCKS),
                    Map.entry("paragraph", LINE),
                    Map.entry("heading", TEXT),
                    Map.entry("bulletList", Set.of("listItem")),
                    Map.entry("orderedList", Set.of("listItem")),
                    Map.entry("listItem", FLOW),
                    Map.entry("blockquote", FLOW),
                    Map.entry("callout", FLOW),
                    Map.entry("table", Set.of("tableRow")),
                    Map.entry("tableRow", Set.of("tableHeader", "tableCell")),
                    Map.entry("tableHeader", FLOW),
                    Map.entry("tableCell", FLOW),
                    Map.entry("image", Set.of()),
                    Map.entry("horizontalRule", Set.of()),
                    Map.entry("hardBreak", Set.of()),
                    Map.entry("text", Set.of()));

    private static final Map<String, Set<String>> ATTRIBUTES =
            Map.of(
                    "heading", Set.of("level"),
                    "orderedList", Set.of("start"),
                    "callout", Set.of("tone"),
                    "image", Set.of("imageId", "alt", "caption"));

    /** Blocks that mean nothing without content. */
    private static final Set<String> NEVER_EMPTY =
            Set.of("bulletList", "orderedList", "listItem", "table", "tableRow");

    private static final Pattern CONTROL = Pattern.compile("[\\p{Cntrl}&&[^\\t]]|\\p{Cs}");
    private static final Pattern BAD_IN_LINK = Pattern.compile("[\\s\\p{Cntrl}\\\\<>\"`]|\\p{Cs}");

    private int nodes;
    private int characters;
    private int links;
    private int images;

    private RichTextPolicy() {}

    /** The checked tree, or CONTENT_REFUSED with the reason and where it was found. */
    public static RichNode read(JsonNode tree) {
        return new RichTextPolicy().node(tree, Set.of("doc"), "content", 0);
    }

    /** Pictures in the order of the text. */
    public static Set<UUID> imageIds(RichNode node) {
        var ids = new LinkedHashSet<UUID>();
        collectImages(node, ids);
        return ids;
    }

    /** All words, with a space or a line break between blocks. */
    public static String text(RichNode node) {
        var text = new StringBuilder();
        appendText(node, text);
        return text.toString().replaceAll("[ \\t]+", " ").replaceAll(" ?\\n[ \\n]*", "\n").strip();
    }

    /** The beginning of the text without its headings, cut between two words. */
    public static String excerpt(RichNode doc) {
        var body = doc.children().stream().filter(node -> !node.type().equals("heading")).toList();
        String text =
                text(new RichNode("doc", null, null, null, body)).replaceAll("\\s+", " ").strip();
        if (text.length() <= EXCERPT) return text;
        int end = text.lastIndexOf(' ', EXCERPT);
        // A single endless word: cut it, but never through a character of two parts.
        if (end < EXCERPT / 2)
            end = Character.isHighSurrogate(text.charAt(EXCERPT - 1)) ? EXCERPT - 1 : EXCERPT;
        return text.substring(0, end).stripTrailing() + "…";
    }

    public static int readingMinutes(RichNode node) {
        String text = text(node);
        int words = text.isEmpty() ? 0 : text.split("\\s+").length;
        return Math.max(1, Math.ceilDiv(words, WORDS_PER_MINUTE));
    }

    private RichNode node(JsonNode tree, Set<String> allowed, String path, int depth) {
        if (!tree.isObject()) throw refused("SHAPE", path);
        String type = tree.path("type").isString() ? tree.path("type").asString() : "";
        if (!allowed.contains(type)) throw refused("BLOCK", path);
        if (depth > MAX_DEPTH) throw refused("DEPTH", path);
        if (++nodes > MAX_NODES) throw refused("SIZE", path);
        boolean isText = type.equals("text");
        requireOnly(
                tree,
                isText ? Set.of("type", "text", "marks") : Set.of("type", "attrs", "content"),
                path);
        if (isText)
            return new RichNode(
                    type, null, marks(tree.get("marks"), path), words(tree, path), null);
        var attributes = attributes(type, tree.get("attrs"), path);
        var content = children(type, tree.get("content"), path, depth);
        return new RichNode(type, attributes, null, null, content);
    }

    private List<RichNode> children(String type, JsonNode content, String path, int depth) {
        if (content != null && !content.isArray()) throw refused("SHAPE", path);
        List<RichNode> children = new ArrayList<>();
        if (content != null)
            for (var child : content)
                children.add(
                        node(
                                child,
                                CHILDREN.get(type),
                                path + "." + type + "[" + children.size() + "]",
                                depth + 1));
        if (children.isEmpty()) {
            if (NEVER_EMPTY.contains(type)) throw refused("SHAPE", path);
            return null;
        }
        if (type.equals("table")) requireRectangle(children, path);
        return List.copyOf(children);
    }

    private static void requireRectangle(List<RichNode> rows, String path) {
        int columns = rows.getFirst().children().size();
        if (columns > MAX_COLUMNS || rows.stream().anyMatch(r -> r.children().size() != columns))
            throw refused("TABLE", path);
    }

    private String words(JsonNode tree, String path) {
        var text = tree.get("text");
        if (text == null || !text.isString() || text.asString().isEmpty())
            throw refused("SHAPE", path);
        String words = text.asString();
        requirePlain(words, path);
        characters += words.length();
        if (characters > MAX_CHARACTERS) throw refused("SIZE", path);
        return words;
    }

    private RichNode.Attributes attributes(String type, JsonNode attrs, String path) {
        var known = ATTRIBUTES.getOrDefault(type, Set.of());
        if (attrs != null) {
            if (!attrs.isObject()) throw refused("SHAPE", path);
            requireOnly(attrs, known, path);
        }
        return switch (type) {
            case "heading" ->
                    new RichNode.Attributes(
                            number(attrs, "level", 2, 4, path), null, null, null, null, null);
            case "orderedList" ->
                    attrs == null || !attrs.has("start")
                            ? null
                            : new RichNode.Attributes(
                                    null,
                                    number(attrs, "start", 1, 9_999, path),
                                    null,
                                    null,
                                    null,
                                    null);
            case "callout" ->
                    new RichNode.Attributes(null, null, tone(attrs, path), null, null, null);
            case "image" -> {
                if (++images > MAX_IMAGES) throw refused("IMAGES", path);
                yield new RichNode.Attributes(
                        null,
                        null,
                        null,
                        id(attrs, path),
                        caption(attrs, "alt", path),
                        caption(attrs, "caption", path));
            }
            default -> null;
        };
    }

    private static int number(JsonNode attrs, String name, int min, int max, String path) {
        var value = attrs == null ? null : attrs.get(name);
        if (value == null || !value.isInt() || value.asInt() < min || value.asInt() > max)
            throw refused("ATTRIBUTE", path);
        return value.asInt();
    }

    private static CalloutTone tone(JsonNode attrs, String path) {
        String value = string(attrs, "tone", path);
        for (var tone : CalloutTone.values()) if (tone.name().equals(value)) return tone;
        throw refused("ATTRIBUTE", path);
    }

    private static UUID id(JsonNode attrs, String path) {
        String value = string(attrs, "imageId", path);
        if (value == null || !value.matches("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}"))
            throw refused("ATTRIBUTE", path);
        return UUID.fromString(value);
    }

    /** Null without one. */
    private static String caption(JsonNode attrs, String name, String path) {
        String value = string(attrs, name, path);
        if (value == null || value.isBlank()) return null;
        if (value.length() > MAX_CAPTION) throw refused("SIZE", path);
        requirePlain(value, path);
        return value.strip();
    }

    private static String string(JsonNode attrs, String name, String path) {
        var value = attrs == null ? null : attrs.get(name);
        if (value == null) return null;
        if (!value.isString()) throw refused("ATTRIBUTE", path);
        return value.asString();
    }

    private List<RichNode.Mark> marks(JsonNode marks, String path) {
        if (marks == null) return null;
        if (!marks.isArray()) throw refused("SHAPE", path);
        List<RichNode.Mark> read = new ArrayList<>();
        Set<String> seen = new LinkedHashSet<>();
        for (var mark : marks) {
            if (!mark.isObject()) throw refused("SHAPE", path);
            requireOnly(mark, Set.of("type", "attrs"), path);
            String type = mark.path("type").isString() ? mark.path("type").asString() : "";
            if (!Set.of("bold", "italic", "link").contains(type) || !seen.add(type))
                throw refused("MARK", path);
            boolean link = type.equals("link");
            if (!link && mark.has("attrs")) throw refused("ATTRIBUTE", path);
            read.add(new RichNode.Mark(type, link ? link(mark.get("attrs"), path) : null));
        }
        return read.isEmpty() ? null : List.copyOf(read);
    }

    private RichNode.Link link(JsonNode attrs, String path) {
        if (attrs == null || !attrs.isObject()) throw refused("LINK", path);
        requireOnly(attrs, Set.of("href"), path);
        String href = string(attrs, "href", path);
        if (!isSafe(href)) throw refused("LINK", path);
        if (++links > MAX_LINKS) throw refused("LINKS", path);
        return new RichNode.Link(href);
    }

    /** An address on the web over https, or a page of this site. */
    static boolean isSafe(String href) {
        if (href == null
                || href.isEmpty()
                || href.length() > MAX_HREF
                || BAD_IN_LINK.matcher(href).find()) return false;
        try {
            var uri = new URI(href);
            if (href.startsWith("/")) return !href.startsWith("//") && uri.getScheme() == null;
            return "https".equalsIgnoreCase(uri.getScheme())
                    && uri.getHost() != null
                    && uri.getRawUserInfo() == null;
        } catch (URISyntaxException e) {
            return false;
        }
    }

    private static void requireOnly(JsonNode object, Set<String> names, String path) {
        for (String name : object.propertyNames())
            if (!names.contains(name)) throw refused("ATTRIBUTE", path);
    }

    private static void requirePlain(String text, String path) {
        if (CONTROL.matcher(text).find()) throw refused("CHARACTER", path);
    }

    private static void collectImages(RichNode node, Set<UUID> ids) {
        if (node.type().equals("image")) ids.add(node.attrs().imageId());
        node.children().forEach(child -> collectImages(child, ids));
    }

    private static void appendText(RichNode node, StringBuilder text) {
        if (node.text() != null) text.append(node.text());
        node.children().forEach(child -> appendText(child, text));
        if (!node.type().equals("text")) text.append('\n');
    }

    private static ApiException refused(String reason, String path) {
        return new ApiException(
                CommunityError.CONTENT_REFUSED, Map.of("reason", reason, "path", path));
    }
}
