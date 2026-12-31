package com.bandup.modules.vocabulary.policy;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Which words an English word may be a regular form of. Guesses only: whoever asks looks each of
 * them up. Irregular forms are in the dictionary itself.
 */
public final class WordFormPolicy {
    private static final Pattern AROUND =
            Pattern.compile("^[^\\p{L}\\p{N}]+|(?<!s)'$|[^\\p{L}\\p{N}']+$");

    private static final Pattern VOWEL = Pattern.compile("[aeiouy]");

    /** hop, us: one vowel between consonants, so that the e of hope was dropped before -ing. */
    private static final Pattern SHORT = Pattern.compile("[^aeiou]*[aeiou][^aeiouwxy]");

    private static final Pattern TWICE = Pattern.compile(".*([b-df-hj-np-tv-z])\\1");

    /** They end like a form, and what would be left is another word. */
    private static final Set<String> WHOLE =
            Set.of(
                    """
                    news lens series species physics means always perhaps towards this his its as was has
                    does yes gas bus plus thus status virus campus focus bonus basis crisis analysis
                    during evening morning ceiling wedding nothing something anything everything
                    red hundred sacred wicked naked need indeed seed feed weed speed breed greed
                    her other mother father brother another rather either neither whether weather
                    corner offer number water after ever never over under order paper power tower
                    flower shower master matter letter butter better summer winter dinner bitter
                    river silver finger proper cover answer member former latter chapter career
                    beer deer peer steer sheer layer meter meteor tiger computer rubber fewer sober
                    best rest test west guest quest forest interest honest modest harvest digest
                    earnest request suggest protest contest arrest invest manifest
                    only early family reply apply supply july fly rely ally belly jelly lily ugly
                    imply comply multiply assembly butterfly italy
                    """
                            .strip()
                            .split("\\s+"));

    private WordFormPolicy() {}

    /** How a word is looked up: in lower case, without the marks around it. */
    public static String key(String text) {
        String word =
                text.toLowerCase(Locale.ROOT).replace('’', '\'').strip().replaceAll("\\s+", " ");
        return AROUND.matcher(word).replaceAll("");
    }

    /**
     * The most likely first. Empty for a phrase and for a word that is no form.
     *
     * @param word a {@link #key}
     */
    public static List<String> bases(String word) {
        Set<String> bases = new LinkedHashSet<>();
        if (word.endsWith("'s")) bases.add(cut(word, 2));
        else if (word.endsWith("s'")) {
            bases.add(cut(word, 1));
            bases.addAll(bases(cut(word, 1)));
        } else if (word.indexOf(' ') < 0 && !WHOLE.contains(word)) {
            if (word.endsWith("s")) plural(word, bases);
            else if (word.endsWith("ed")) ending(word, 2, bases);
            else if (word.endsWith("ing")) ending(word, 3, bases);
            else if (word.endsWith("er")) ending(word, 2, bases);
            else if (word.endsWith("est")) ending(word, 3, bases);
            else if (word.endsWith("ly")) adverb(word, bases);
        }
        bases.removeIf(base -> base.length() < 2 || !VOWEL.matcher(base).find());
        return List.copyOf(bases);
    }

    private static void plural(String word, Set<String> bases) {
        if (word.matches(".*(ss|us|is)")) return;
        if (word.endsWith("ies") && word.length() > 4) bases.add(cut(word, 3) + "y");
        if (word.endsWith("ves")) {
            bases.add(cut(word, 3) + "f");
            bases.add(cut(word, 3) + "fe");
        }
        if (word.matches(".*(s|x|z|ch|sh|o)es")) bases.add(cut(word, 2));
        bases.add(cut(word, 1));
    }

    private static void ending(String word, int length, Set<String> bases) {
        String stem = cut(word, length);
        if (!VOWEL.matcher(stem).find()) return;
        // agreed, freer
        if (stem.endsWith("e")) {
            bases.add(length == 3 && word.endsWith("ing") ? stem : stem + "e");
            return;
        }
        if (stem.endsWith("i") && !word.endsWith("ing")) bases.add(cut(stem, 1) + "y");
        if (word.endsWith("ing") && stem.matches("[^aeiou]+y")) bases.add(cut(stem, 1) + "ie");
        if (SHORT.matcher(stem).matches()) bases.add(stem + "e");
        bases.add(stem);
        if (TWICE.matcher(stem).matches()) bases.add(cut(stem, 1));
        bases.add(stem + "e");
    }

    private static void adverb(String word, Set<String> bases) {
        String stem = cut(word, 2);
        if (stem.endsWith("i")) bases.add(cut(stem, 1) + "y");
        if (stem.endsWith("ical")) bases.add(cut(stem, 2));
        if (stem.endsWith("u")) bases.add(stem + "e");
        bases.add(stem);
        // simply, fully
        bases.add(cut(word, 1) + "e");
        bases.add(cut(word, 1));
    }

    private static String cut(String word, int letters) {
        return word.substring(0, word.length() - letters);
    }
}
