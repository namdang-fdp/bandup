package com.bandup.modules.vocabulary.policy;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import java.util.List;

class ReusePolicyTest {
    @Test
    void findsWholePhrasesWithoutTheirArticle() {
        assertThat(
                        ReusePolicy.reused(
                                "My Cloth bag is old.\nI sort waste (at home) and go cycling.",
                                List.of(
                                        "a cloth bag",
                                        "A cloth bag",
                                        "to sort waste",
                                        "cycle",
                                        "an age",
                                        "home) and")))
                .containsExactly("a cloth bag", "to sort waste", "home) and");
        assertThat(ReusePolicy.reused("I use túi vải.", List.of("a cloth bag"))).isEmpty();
    }
}
