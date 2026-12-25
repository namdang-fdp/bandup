package com.bandup.modules.practice.dictation.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.dictation.policy.WordDiffPolicy.Word;
import com.bandup.modules.practice.policy.TextPolicy;

import org.junit.jupiter.api.Test;

import java.util.List;

class DictationPolicyTest {
    /** One line per word: the status, what was said and what was typed. */
    private static List<String> compare(String expected, String typed) {
        return WordDiffPolicy.compare(expected, typed).stream()
                .map(DictationPolicyTest::describe)
                .toList();
    }

    private static String describe(Word word) {
        return word.status() + " " + word.expected() + "/" + word.typed();
    }

    private static List<String> mistakes(String expected, String typed) {
        return compare(expected, typed).stream().filter(w -> !w.startsWith("CORRECT")).toList();
    }

    @Test
    void namesEveryMistake() {
        String said = "My brother takes a bus to the old library every day after his class.";
        assertThat(
                        mistakes(
                                said,
                                "my brother take bus to the old library every day after his class"))
                .containsExactly("WRONG takes/take", "MISSING a/null");
        assertThat(TextPolicy.words(said)).hasSize(14);
        assertThat(mistakes("The red car.", "the very red car now"))
                .containsExactly("EXTRA null/very", "EXTRA null/now");
        assertThat(compare("The red car.", "a b c"))
                .containsExactly("WRONG The/a", "WRONG red/b", "WRONG car./c");
        assertThat(compare("Go home.", ""))
                .containsExactly("MISSING Go/null", "MISSING home./null");
        assertThat(compare("Go", "Go")).containsExactly("CORRECT Go/Go");
    }

    @Test
    void ignoresHowItIsWritten() {
        assertThat(mistakes("I can't, sorry!", "i can’t sorry")).isEmpty();
        assertThat(mistakes("A well-known café – really.", "a well known cafe really")).isEmpty();
    }
}
