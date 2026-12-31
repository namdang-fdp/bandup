package com.bandup.modules.vocabulary.policy;

import com.bandup.common.config.ApiConfiguration;
import com.bandup.modules.vocabulary.entity.WordSound;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/** Which words get a file that reads them, under which name, and how much that may cost. */
public final class WordSoundPolicy {
    /** A word that brought nothing this often is left to the voice of the device. */
    public static final int MOST_TRIES = 3;

    /** 100,000 characters of a neural voice. */
    public static final BigDecimal MONTHLY_USD = new BigDecimal("1.60");

    public static final BigDecimal CHARACTER_USD = new BigDecimal("0.000016");

    /** Of a word or phrase that is read. */
    private static final int LONGEST = 100;

    /**
     * Said in more than one way, by meaning. The same words as SAID_BY_MEANING of
     * tools/dictionary/build.py; a test keeps the two equal.
     */
    static final Set<String> SAID_BY_MEANING =
            Set.of(
                    """
                    abstract abuse advocate alternate appropriate approximate articulate
                    associate attribute august bass bow buffet close combat combine compact
                    compound compress conduct conflict conscript console contest content
                    contract contrast converse convert convict coordinate decrease defect
                    delegate deliberate desert diffuse digest discharge discount dove duplicate
                    elaborate entrance escort estimate excuse exploit export extract graduate
                    house import imprint incense incline increase insert insult intimate
                    invalid lead live minute misuse moderate object overlap perfect permit
                    polish present produce progress project protest read rebel record refill
                    refund refuse reject resume row separate sewer sow subject suspect tear
                    transfer transplant transport upset use used wind wound
                    """
                            .strip()
                            .split("\\s+"));

    private static final Pattern SPACES = Pattern.compile("[\\s\\p{Z}]+");
    private static final Pattern APOSTROPHES = Pattern.compile("[’‘ʼ`´]");

    /** Read as letters or digits, or not a word at all. */
    private static final Pattern UNSPOKEN = Pattern.compile("[\\p{N}\\p{Cc}/\\\\()\\[\\]{}<>]");

    private static final Pattern LETTER = Pattern.compile("\\p{L}");

    /** The first of the transcriptions between slashes or brackets. */
    private static final Pattern MARKED = Pattern.compile("/([^/]*)/|\\[([^\\]]*)\\]");

    /** The sounds of British English as dictionaries write them; ai-service takes no others. */
    private static final Pattern SOUNDS =
            Pattern.compile("[abdefghijklmnprstuvwzæðŋɐɑɒɔəɛɜɡɪɹʃʊʌʒθːˈˌ͡. ]+");

    private WordSoundPolicy() {}

    /** The files that were found for some cards. */
    public record Files(Map<WordSound.Key, UUID> ids) {
        /** The address of the file that reads the word of a card, or null. */
        public String of(String term, String ipa) {
            return key(term, ipa)
                    .map(ids::get)
                    .map(id -> ApiConfiguration.V1 + "/word-sounds/" + id + ".mp3")
                    .orElse(null);
        }
    }

    /** The text to read: as written, with single spaces and a straight apostrophe. */
    public static String spelling(String term) {
        String text = Normalizer.normalize(term, Normalizer.Form.NFC);
        text = APOSTROPHES.matcher(text).replaceAll("'");
        return SPACES.matcher(text).replaceAll(" ").strip();
    }

    /** The same word, however it was typed. */
    public static String normalised(String term) {
        return spelling(term).toLowerCase(Locale.ROOT);
    }

    /**
     * The name of the file of a card. Empty when there is none: the word has digits, slashes or
     * brackets, or it is said by meaning and the card does not say clearly how.
     */
    public static Optional<WordSound.Key> key(String term, String ipa) {
        String word = normalised(term);
        if (word.length() > LONGEST
                || UNSPOKEN.matcher(word).find()
                || !LETTER.matcher(word).find()) return Optional.empty();
        boolean byMeaning =
                Stream.of(word, without(word, "s"), without(word, "es"))
                        .anyMatch(SAID_BY_MEANING::contains);
        if (!byMeaning) return Optional.of(new WordSound.Key(word, ""));
        return said(ipa).map(said -> new WordSound.Key(word, said));
    }

    private static String without(String word, String ending) {
        return word.endsWith(ending) ? word.substring(0, word.length() - ending.length()) : word;
    }

    /** The IPA of a card in the symbols of Amazon Polly. */
    private static Optional<String> said(String ipa) {
        if (ipa == null) return Optional.empty();
        var marked = MARKED.matcher(ipa);
        String first =
                marked.find()
                        ? marked.group(1) != null ? marked.group(1) : marked.group(2)
                        : ipa.split("[,;|~]", 2)[0];
        // The r that is only heard before a vowel.
        String sounds = first.replace("(r)", "").strip();
        if (sounds.length() > LONGEST / 2 || !SOUNDS.matcher(sounds).matches())
            return Optional.empty();
        return Optional.of(
                sounds.replace('r', 'ɹ')
                        .replace('ɡ', 'g')
                        .replaceAll("e(?![ɪə])", "ɛ")
                        .replace("eə", "ɛə")
                        .replace("tʃ", "t͡ʃ")
                        .replace("dʒ", "d͡ʒ"));
    }
}
