package com.bandup.common.text;

/**
 * A text without the differences that do not count when one looks for a quotation: upper case, the
 * kind of quotation mark, and how wide a gap is.
 *
 * @param places for each letter of {@code text} where it stands in the original
 */
public record PlainText(String text, int[] places) {
    public static PlainText of(String text) {
        var plain = new StringBuilder();
        var places = new int[text.length()];
        for (int i = 0; i < text.length(); i++) {
            char letter = plain(text.charAt(i));
            boolean again =
                    letter == ' ' && !plain.isEmpty() && plain.charAt(plain.length() - 1) == ' ';
            if (again) continue;
            places[plain.length()] = i;
            plain.append(letter);
        }
        return new PlainText(plain.toString(), places);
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
