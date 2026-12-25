package com.bandup.modules.practice.policy;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import java.util.List;

/** The same examples are in frontend/tests/unit/features/practice/words.test.ts. */
class TextPolicyTest {
    private static List<String> words(String text) {
        return TextPolicy.words(text).stream().map(TextPolicy::normalize).toList();
    }

    @Test
    void ignoresHowItIsWritten() {
        assertThat(words("I can't, sorry!")).isEqualTo(words("i can’t sorry"));
        assertThat(words("A well-known café – really."))
                .isEqualTo(words("a well known cafe really"));
        assertThat(words("My brother takes a bus to the old library every day after his class."))
                .hasSize(14);
    }
}
