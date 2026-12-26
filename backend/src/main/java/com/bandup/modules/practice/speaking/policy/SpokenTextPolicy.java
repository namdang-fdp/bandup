package com.bandup.modules.practice.speaking.policy;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

/** The Markdown of a test as somebody would say it aloud. */
public final class SpokenTextPolicy {
    /**
     * A topic to talk about: the statement, what could be said about it, and what is asked
     * afterwards.
     */
    public record Topic(String statement, List<String> ideas, List<String> questions) {}

    private static final Pattern IMAGE = Pattern.compile("!\\[[^\\]]*]\\([^)]*\\)");
    private static final Pattern LINK = Pattern.compile("\\[([^\\]]*)]\\([^)]*\\)");
    private static final Pattern TAG = Pattern.compile("<[^<>]{0,200}>");
    private static final Pattern MARKS =
            Pattern.compile("(?<![\\p{L}\\p{N}])[*_]{1,3}|[*_]{1,3}(?![\\p{L}\\p{N}])|~~|`+");
    private static final Pattern PREFIX = Pattern.compile("^\\s*(#{1,6}\\s+|>\\s?)+");
    private static final Pattern BULLET = Pattern.compile("^\\s*[-*+•]\\s+(.+)$");
    private static final Pattern NUMBERED = Pattern.compile("^\\s*\\d{1,2}[.)]\\s+(.+)$");
    private static final Pattern RULE = Pattern.compile("^\\s*([-*_]\\s*){3,}$");

    private SpokenTextPolicy() {}

    /** One paragraph. Lists become sentences, tables and pictures are left out. */
    public static String spoken(String markdown) {
        var sentences = new ArrayList<String>();
        for (String line : lines(markdown)) {
            var item = BULLET.matcher(line);
            var numbered = NUMBERED.matcher(line);
            sentences.add(
                    plain(
                            item.matches()
                                    ? item.group(1)
                                    : numbered.matches() ? numbered.group(1) : line));
        }
        return join(sentences);
    }

    /** Bullets are ideas and numbered lines are questions. Everything else is the statement. */
    public static Topic topic(String markdown) {
        var statement = new ArrayList<String>();
        var ideas = new ArrayList<String>();
        var questions = new ArrayList<String>();
        for (String line : lines(markdown)) {
            var idea = BULLET.matcher(line);
            var question = NUMBERED.matcher(line);
            if (idea.matches()) add(ideas, idea.group(1));
            else if (question.matches()) add(questions, question.group(1));
            else add(statement, line);
        }
        return new Topic(join(statement), List.copyOf(ideas), List.copyOf(questions));
    }

    private static List<String> lines(String markdown) {
        return markdown == null
                ? List.of()
                : markdown.lines()
                        .filter(line ->
                                !line.isBlank()
                                        && !line.stripLeading().startsWith("|")
                                        && !RULE.matcher(line).matches())
                        .toList();
    }

    private static void add(List<String> items, String line) {
        String text = plain(line);
        if (!text.isEmpty()) items.add(text);
    }

    private static String plain(String line) {
        String text = PREFIX.matcher(line).replaceFirst("");
        text = LINK.matcher(IMAGE.matcher(text).replaceAll(" ")).replaceAll("$1");
        text = MARKS.matcher(TAG.matcher(text).replaceAll(" ")).replaceAll("");
        text =
                text.replace("&nbsp;", " ")
                        .replace("&lt;", "<")
                        .replace("&gt;", ">")
                        .replace("&quot;", "\"")
                        .replace("&#39;", "'")
                        .replace("&amp;", "&");
        // What cannot be heard would be refused by the voice.
        return text.replaceAll("\\p{Cntrl}", " ").replaceAll("\\s+", " ").strip();
    }

    /** Lines without a full stop would run into each other. */
    private static String join(List<String> parts) {
        var text = new StringBuilder();
        for (String part : parts) {
            if (part.isEmpty()) continue;
            if (!text.isEmpty()) {
                if (Character.isLetterOrDigit(text.charAt(text.length() - 1))) text.append('.');
                text.append(' ');
            }
            text.append(part);
        }
        return text.toString();
    }
}
