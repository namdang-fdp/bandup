package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.vocabulary.entity.WordSound;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Optional;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

class WordSoundPolicyTest {
    @ParameterizedTest
    @CsvSource({
        "'  Bus \u00a0 STOP ',bus stop",
        "o’clock,o'clock",
        "rock‘n’roll,rock'n'roll",
        "cafe\u0301,caf\u00e9"
    })
    void theSameWordHasOneName(String typed, String name) {
        assertThat(WordSoundPolicy.key(typed, null)).contains(new WordSound.Key(name, ""));
    }

    @ParameterizedTest
    @ValueSource(strings = {"24/7", "and/or", "3D", "look (at)", "a [b]", "<b>", "...", "  "})
    void whatIsNotReadByItsLettersHasNoFile(String term) {
        assertThat(WordSoundPolicy.key(term, "/ə/")).isEmpty();
    }

    @ParameterizedTest
    @CsvSource(
            delimiter = '|',
            value = {
                "record|/ˈrekɔːd/|ˈɹɛkɔːd",
                "record|/rɪˈkɔːd/; /ˈrekɔːd/|ɹɪˈkɔːd",
                "Records|[ˈrekɔːdz]|ˈɹɛkɔːdz",
                "uses|ˈjuːzɪz, ˈjuːsɪz|ˈjuːzɪz",
                "tear|/teə(r)/|tɛə",
                "live|/leɪ/|leɪ",
                "object|/ˈɒbdʒɪkt/|ˈɒbd͡ʒɪkt",
                "excuse|/ɪkˈskjuːz/|ɪkˈskjuːz"
            })
    void aWordSaidByMeaningFollowsItsCard(String term, String ipa, String said) {
        assertThat(WordSoundPolicy.key(term, ipa).map(WordSound.Key::said)).contains(said);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "  ", "//", "/ˈrekɚd/", "/RECORD/", "<phoneme>", "\"/>"})
    void withoutAClearWayOfSayingItThereIsNoFile(String ipa) {
        assertThat(WordSoundPolicy.key("record", ipa)).isEmpty();
    }

    @Test
    void anyOtherWordIsReadByItsLetters() {
        assertThat(WordSoundPolicy.key("commute", null))
                .isEqualTo(WordSoundPolicy.key("commute", "/wrong/"))
                .isEqualTo(Optional.of(new WordSound.Key("commute", "")));
        assertThat(WordSoundPolicy.key("a".repeat(101), null)).isEmpty();
    }

    /** The dictionary leaves these without a transcription for the same reason. */
    @Test
    void theWordsSaidByMeaningAreThoseOfTheDictionary() throws IOException {
        var script = Files.readString(Path.of("../tools/dictionary/build.py"));
        var list =
                Pattern.compile("SAID_BY_MEANING = set\\(\\s*((?:\"[^\"]*\"\\s*)+)\\.split\\(\\)")
                        .matcher(script);
        assertThat(list.find()).isTrue();
        var words = list.group(1).replaceAll("\"\\s*\"", "").replace("\"", "").strip();
        assertThat(WordSoundPolicy.SAID_BY_MEANING)
                .isEqualTo(Arrays.stream(words.split("\\s+")).collect(Collectors.toSet()));
    }
}
