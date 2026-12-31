package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

class WordFormPolicyTest {
    /** The first guess has to be the word: the search stops at the first one that has a meaning. */
    @ParameterizedTest
    @CsvSource({
        "sailor's, sailor",
        "sailors', sailors",
        "tides, tide",
        "cities, city",
        "boxes, box",
        "churches, church",
        "potatoes, potato",
        "wolves, wolf",
        "walked, walk",
        "carried, carry",
        "hoped, hope",
        "added, add",
        "visited, visit",
        "agreed, agree",
        "walking, walk",
        "making, make",
        "hoping, hope",
        "using, use",
        "going, go",
        "telling, tell",
        "reading, read",
        "playing, play",
        "lying, lie",
        "older, old",
        "later, late",
        "easier, easy",
        "oldest, old",
        "happiest, happy",
        "quickly, quick",
        "easily, easy",
        "truly, true",
        "basically, basic",
    })
    void theBaseComesFirst(String form, String base) {
        assertThat(WordFormPolicy.bases(form)).first().isEqualTo(base);
    }

    /** What is tried before it is no English word. */
    @ParameterizedTest
    @CsvSource({
        "stopped, stop",
        "running, run",
        "bigger, big",
        "biggest, big",
        "deciding, decide",
        "compared, compare",
        "simply, simple",
        "fully, full",
        "horses, horse",
        "largest, large",
        "knives, knife",
        "sailors', sailor",
        "trying, try",
    })
    void theBaseIsAmongTheGuesses(String form, String base) {
        assertThat(WordFormPolicy.bases(form)).contains(base);
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "news",
                "thing",
                "red",
                "bus",
                "glass",
                "this",
                "bed",
                "need",
                "seed",
                "king",
                "spring",
                "her",
                "corner",
                "offer",
                "number",
                "best",
                "forest",
                "only",
                "early",
                "family",
                "tide",
                "a",
                "harbour walls"
            })
    void aWholeWordIsNotCut(String word) {
        assertThat(WordFormPolicy.bases(word)).isEmpty();
    }

    @Test
    void theKeyIsWithoutWhatStandsAround() {
        assertThat(WordFormPolicy.key(" “The  Tide’s,” ")).isEqualTo("the tide's");
        assertThat(WordFormPolicy.key("sailors’")).isEqualTo("sailors'");
        assertThat(WordFormPolicy.key("—")).isEmpty();
    }
}
