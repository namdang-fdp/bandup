package com.bandup.modules.practice.policy;

import com.bandup.modules.practice.policy.PassagePolicy.Span;

import java.text.BreakIterator;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Cuts a transcript into the sentences a learner writes down.
 *
 * <p>shortcut: stored clips are only cut again when content has a new version of them, so a change
 * to these rules must also change practice.clip.source_version.
 */
public final class SentencePolicy {
    private static final Pattern MARKDOWN = Pattern.compile("[*_#`>]+");
    private static final Pattern LABEL =
            Pattern.compile("^(\\p{Lu}[\\p{L}\\p{N} .'’–-]{0,30}):\\s+");
    private static final Pattern SPEAKER =
            Pattern.compile("(Man|Woman|Boy|Girl|Speaker|Narrator|Teacher|Student)( \\w+)?");
    private static final String NUMBER =
            "(?:\\d+|(?:twenty|thirty|forty)(?:[ -](?:one|two|three|four|five|six|seven|eight|nine))?"
                    + "|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen"
                    + "|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)";

    /** Says which questions come next, for example "Questions 1 to 5." */
    private static final Pattern HEADING =
            Pattern.compile(
                    "(?:question|part|section)s? "
                            + NUMBER
                            + "(?: ?(?:to|and|through|[,–-]) ?"
                            + NUMBER
                            + ")*[.:]?",
                    Pattern.CASE_INSENSITIVE);

    private static final Pattern TITLE = Pattern.compile("\\b(Mr|Mrs|Ms|Dr|Prof)\\.$");

    private SentencePolicy() {}

    /**
     * Where the sentences of one paragraph are. Together with the gaps between them they are all.
     */
    public static List<Span> sentences(String paragraph) {
        var breaks = BreakIterator.getSentenceInstance(Locale.ENGLISH);
        // A line may end in the middle of a sentence.
        breaks.setText(paragraph.replace('\n', ' '));
        List<Span> sentences = new ArrayList<>();
        int start = breaks.first();
        for (int end = breaks.next(); end != BreakIterator.DONE; end = breaks.next()) {
            String sentence = paragraph.substring(start, end).stripTrailing();
            if (end < paragraph.length() && TITLE.matcher(sentence).find()) continue;
            sentences.add(new Span(start, start + sentence.length()));
            start = end;
        }
        return sentences;
    }

    public static List<String> split(String transcript) {
        var lines = MARKDOWN.matcher(transcript).replaceAll("").lines().map(String::strip).toList();
        var labels = lines.stream().map(SentencePolicy::label).toList();
        List<String> sentences = new ArrayList<>();
        for (int i = 0; i < lines.size(); i++) {
            String label = labels.get(i);
            // One capitalised word and a colon may just be a sentence; a speaker comes back.
            boolean dropped =
                    label != null
                            && (SPEAKER.matcher(label).matches()
                                    || HEADING.matcher(label).matches()
                                    || labels.stream().filter(label::equals).count() > 1);
            split(dropped ? lines.get(i).substring(label.length() + 1) : lines.get(i), sentences);
        }
        return sentences;
    }

    private static String label(String line) {
        var match = LABEL.matcher(line);
        return match.find() ? match.group(1) : null;
    }

    private static void split(String line, List<String> sentences) {
        var breaks = BreakIterator.getSentenceInstance(Locale.ENGLISH);
        breaks.setText(line);
        int start = breaks.first();
        for (int end = breaks.next(); end != BreakIterator.DONE; end = breaks.next()) {
            String sentence = line.substring(start, end).strip();
            if (end < line.length() && TITLE.matcher(sentence).find()) continue;
            start = end;
            if (!TextPolicy.normalize(sentence).isEmpty() && !HEADING.matcher(sentence).matches())
                sentences.add(sentence);
        }
    }
}
