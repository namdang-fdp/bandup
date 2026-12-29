package com.bandup.modules.practice.attempt.policy;

import com.bandup.modules.practice.policy.PassagePolicy;
import com.bandup.modules.practice.policy.PassagePolicy.Passage;
import com.bandup.modules.practice.policy.PassagePolicy.Span;
import com.bandup.modules.practice.policy.SentencePolicy;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Finds the sentences of a passage that an explanation quotes, which is where the answer is. It
 * never guesses: a quotation that is not in the passage, or is there twice, tells nothing.
 *
 * <p>The outcome is an answer. Learners may see it only after submitting.
 */
public final class EvidencePolicy {
    /** Shorter ones are mostly a word of the question. */
    private static final int MIN_LENGTH = 8;

    private static final Pattern QUOTED = Pattern.compile("“([^”]*)”|\"([^\"]*)\"");

    private EvidencePolicy() {}

    /** In the order of the passage. Explanations may be null. */
    public static List<Span> find(Passage passage, String... explanations) {
        var text = Plain.of(passage.text());
        List<Span> found = new ArrayList<>();
        for (String explanation : explanations) {
            if (explanation == null) continue;
            for (String quotation : quotations(explanation)) {
                String wanted = Plain.of(quotation).text().strip();
                int first = text.text().indexOf(wanted);
                if (first < 0 || text.text().indexOf(wanted, first + 1) >= 0) continue;
                int last = first + wanted.length() - 1;
                found.add(sentences(passage, text.places()[first], text.places()[last]));
            }
        }
        return joined(found);
    }

    private static List<String> quotations(String explanation) {
        var read = PassagePolicy.read(explanation);
        List<String> quotations = new ArrayList<>();
        // Paragraph by paragraph, so that one lost quotation mark spoils no other.
        for (var block : read.blocks()) {
            var match = QUOTED.matcher(read.text().substring(block.start(), block.end()));
            while (match.find()) {
                String quotation = match.group(1) == null ? match.group(2) : match.group(1);
                if (quotation.strip().length() >= MIN_LENGTH) quotations.add(quotation);
            }
        }
        return quotations;
    }

    /** From the start of the sentence around one place to the end of the one around the other. */
    private static Span sentences(Passage passage, int first, int last) {
        return new Span(sentence(passage, first).start(), sentence(passage, last).end());
    }

    private static Span sentence(Passage passage, int place) {
        for (var block : passage.blocks()) {
            if (place >= block.end()) continue;
            String text = passage.text().substring(block.start(), block.end());
            for (var one : SentencePolicy.sentences(text))
                if (place < block.start() + one.end())
                    return new Span(block.start() + one.start(), block.start() + one.end());
        }
        throw new IllegalArgumentException("No sentence at " + place);
    }

    private static List<Span> joined(List<Span> spans) {
        List<Span> joined = new ArrayList<>();
        for (var span : spans.stream().sorted(Comparator.comparingInt(Span::start)).toList()) {
            var last = joined.isEmpty() ? null : joined.getLast();
            if (last == null || span.start() >= last.end()) joined.add(span);
            else
                joined.set(
                        joined.size() - 1,
                        new Span(last.start(), Math.max(last.end(), span.end())));
        }
        return List.copyOf(joined);
    }

    /** Without the differences that do not count, and where each letter came from. */
    private record Plain(String text, int[] places) {
        static Plain of(String text) {
            var plain = new StringBuilder();
            var places = new int[text.length()];
            for (int i = 0; i < text.length(); i++) {
                char letter = plain(text.charAt(i));
                boolean again =
                        letter == ' '
                                && !plain.isEmpty()
                                && plain.charAt(plain.length() - 1) == ' ';
                if (again) continue;
                places[plain.length()] = i;
                plain.append(letter);
            }
            return new Plain(plain.toString(), places);
        }

        private static char plain(char letter) {
            if (Character.isWhitespace(letter) || Character.isSpaceChar(letter)) return ' ';
            return switch (letter) {
                case '‘', '’', '‚', '‛' -> '\'';
                case '“', '”', '„', '‟' -> '"';
                default -> Character.toLowerCase(letter);
            };
        }
    }
}
