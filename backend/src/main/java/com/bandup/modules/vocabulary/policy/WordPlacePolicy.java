package com.bandup.modules.vocabulary.policy;

import com.bandup.common.text.PlainText;

/**
 * Where a word stands in a passage. Places count in the text of the passage without its Markdown,
 * the same as highlights and evidence.
 */
public final class WordPlacePolicy {
    private final String original;
    private final PlainText passage;

    public WordPlacePolicy(String passage) {
        original = passage;
        this.passage = PlainText.of(passage);
    }

    /** From {@code start} up to and without {@code end}. */
    public record Place(int start, int end) {}

    /**
     * In the sentence the card quotes, else the first time the passage has the whole word. Null
     * when it is not there.
     *
     * @param sentence may be null
     */
    public Place find(String word, String sentence) {
        String wanted = PlainText.of(word).text().strip();
        if (wanted.isEmpty()) return null;
        if (sentence != null) {
            String quoted = PlainText.of(sentence).text().strip();
            int from = quoted.isEmpty() ? -1 : passage.text().indexOf(quoted);
            var place = from < 0 ? null : whole(wanted, from, from + quoted.length());
            if (place != null) return place;
        }
        return whole(wanted, 0, passage.text().length());
    }

    private Place whole(String wanted, int from, int to) {
        String text = passage.text();
        for (int at = text.indexOf(wanted, from);
                at >= 0 && at + wanted.length() <= to;
                at = text.indexOf(wanted, at + 1)) {
            int end = at + wanted.length();
            if (!joins(text, at) && !joins(text, end))
                return new Place(passage.places()[at], passage.places()[end - 1] + 1);
        }
        return null;
    }

    /** What the learner marked, out to the ends of the words it touches. Null outside the text. */
    public Place widen(int start, int length) {
        int end = start + length;
        if (start < 0 || length <= 0 || end > original.length()) return null;
        while (start < end && !Character.isLetterOrDigit(original.charAt(start))) start++;
        while (end > start && !Character.isLetterOrDigit(original.charAt(end - 1))) end--;
        if (start == end) return null;
        while (joins(original, start)) start--;
        while (joins(original, end)) end++;
        return new Place(start, end);
    }

    /** Whether this place is in the middle of a word. */
    private static boolean joins(String text, int at) {
        return at > 0
                && at < text.length()
                && Character.isLetterOrDigit(text.charAt(at - 1))
                && Character.isLetterOrDigit(text.charAt(at));
    }
}
