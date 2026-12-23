package com.bandup.modules.practice.dictation.policy;

import com.bandup.modules.practice.policy.TextPolicy;

import java.text.BreakIterator;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Cuts a transcript into the sentences a learner writes down.
 *
 * <p>shortcut: saved progress points at the position of a sentence, so a change to these rules must
 * delete practice.dictation_sentence.
 */
public final class SentencePolicy {
    private static final Pattern MARKDOWN = Pattern.compile("[*_#`>]+");
    private static final Pattern LABEL =
            Pattern.compile("^(\\p{Lu}[\\p{L}\\p{N} .'’-]{0,30}):\\s+");
    private static final Pattern SPEAKER =
            Pattern.compile("(Man|Woman|Boy|Girl|Speaker|Narrator|Teacher|Student)( \\w+)?");
    private static final Pattern TITLE = Pattern.compile("\\b(Mr|Mrs|Ms|Dr|Prof)\\.$");

    private SentencePolicy() {}

    public static List<String> split(String transcript) {
        var lines = MARKDOWN.matcher(transcript).replaceAll("").lines().map(String::strip).toList();
        var labels = lines.stream().map(SentencePolicy::label).toList();
        List<String> sentences = new ArrayList<>();
        for (int i = 0; i < lines.size(); i++) {
            String label = labels.get(i);
            // One capitalised word and a colon may just be a sentence; a speaker comes back.
            boolean speaker =
                    label != null
                            && (SPEAKER.matcher(label).matches()
                                    || labels.stream().filter(label::equals).count() > 1);
            split(speaker ? lines.get(i).substring(label.length() + 1) : lines.get(i), sentences);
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
            if (!TextPolicy.normalize(sentence).isEmpty()) sentences.add(sentence);
        }
    }
}
