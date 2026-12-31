package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.policy.PassagePolicy;
import com.bandup.modules.vocabulary.policy.WordPlacePolicy.Place;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

import java.nio.file.Path;

class WordPlacePolicyTest {
    /** The word the policy found, as it stands in the passage. */
    private static String found(String passage, String word, String sentence) {
        var place = new WordPlacePolicy(passage).find(word, sentence);
        return place == null ? null : passage.substring(place.start(), place.end());
    }

    @Test
    void findsAWordWhateverTheCaseTheQuotesAndTheGaps() {
        assertThat(found("The harbour  Wall is old.", "harbour wall", null))
                .isEqualTo("harbour  Wall");
        assertThat(found("The baker’s oven was cold.", "baker's oven", null))
                .isEqualTo("baker’s oven");
        assertThat(found("One tide.", "tides", null)).isNull();
        assertThat(found("One tide.", "  ", null)).isNull();
    }

    @Test
    void takesTheSentenceOfTheCardAndElseTheFirstOne() {
        String passage = "A bank failed.\nShe sat on the bank. The bank was wet.";
        var places = new WordPlacePolicy(passage);
        assertThat(places.find("bank", "She sat on  the bank."))
                .isEqualTo(new Place(passage.indexOf("bank."), passage.indexOf("bank.") + 4));
        assertThat(places.find("bank", "Not in the passage.").start()).isEqualTo(2);
        assertThat(places.find("bank", null).start()).isEqualTo(2);
        assertThat(places.find("failed", "She sat on the bank.").start()).isEqualTo(7);
    }

    @Test
    void onlyFindsWholeWords() {
        assertThat(new WordPlacePolicy("Start the art class.").find("art", null))
                .isEqualTo(new Place(10, 13));
        assertThat(found("Starting", "art", null)).isNull();
        assertThat(found("a well-known port", "known", null)).isEqualTo("known");
    }

    @Test
    void widensAMarkToTheWordsItTouches() {
        var places = new WordPlacePolicy("The harbour wall, again.");
        assertThat(places.widen(6, 8)).isEqualTo(new Place(4, 16));
        assertThat(places.widen(3, 14)).isEqualTo(new Place(4, 16));
        assertThat(places.widen(16, 1)).isNull();
        assertThat(places.widen(20, 9)).isNull();
        assertThat(places.widen(-1, 3)).isNull();
        assertThat(places.widen(3, 0)).isNull();
    }

    /** The passages both sides agree on. A place has to lead back to the word it was asked for. */
    @Test
    void countsInTheTextWithoutMarkdown() {
        var cases =
                JsonMapper.shared()
                        .readTree(Path.of("src/test/resources/passage-texts.json").toFile());
        assertThat(cases.size()).isPositive();
        for (var one : cases) {
            String text = PassagePolicy.read(one.path("markdown").asString()).text();
            for (String word : text.split("[^\\p{L}\\p{N}]+"))
                if (!word.isEmpty())
                    assertThat(found(text, word, null))
                            .as(one.path("name").asString() + ": " + word)
                            .isEqualToIgnoringCase(word);
        }
    }
}
