package com.bandup.modules.vocabulary;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.content.catalog.enumType.TestTopic;
import com.bandup.modules.vocabulary.enumType.DeckTopic;

import org.junit.jupiter.api.Test;

import java.util.Arrays;

/** The two modules do not know each other, and learners see one list of topics. */
class DeckTopicTest {
    @Test
    void decksAndTestsHaveTheSameTopics() {
        assertThat(Arrays.stream(DeckTopic.values()).map(Enum::name))
                .containsExactlyElementsOf(
                        Arrays.stream(TestTopic.values()).map(Enum::name).toList());
    }
}
