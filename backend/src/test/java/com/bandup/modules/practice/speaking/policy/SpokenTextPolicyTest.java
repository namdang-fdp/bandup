package com.bandup.modules.practice.speaking.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.speaking.policy.SpokenTextPolicy.Topic;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.List;

class SpokenTextPolicyTest {
    @ParameterizedTest
    @CsvSource(
            delimiterString = "=>",
            value = {
                "What do you do? => What do you do?",
                "**Why** do you *like* it? => Why do you like it?",
                "Is `this` a __good__ idea~~?~~ => Is this a good idea?",
                "## A heading => A heading",
                "> A quote => A quote",
                "See [the map](https://example.org/a_b) now. => See the map now.",
                "Look: ![a chart](https://example.org/x.png) => Look:",
                "A <b>bold</b><br/> move &amp; more => A bold move & more",
                // A name and a sum keep their signs.
                "Use snake_case or 3*4 => Use snake_case or 3*4",
                "<script>alert(1)</script> => alert(1)",
            })
    void nobodyHearsTheMarkup(String markdown, String expected) {
        assertThat(SpokenTextPolicy.spoken(markdown)).isEqualTo(expected);
    }

    @Test
    void linesBecomeSentences() {
        assertThat(
                        SpokenTextPolicy.spoken(
                                "A problem\n\n- first way\n- second way!\n1. a question?\n| a | b |\n---\nThe end"))
                .isEqualTo("A problem. first way. second way! a question? The end");
    }

    @Test
    void whatNobodyCanSayIsLeftOut() {
        assertThat(SpokenTextPolicy.spoken("a\u0000b\tc")).isEqualTo("a b c");
        assertThat(SpokenTextPolicy.spoken(null)).isEmpty();
        assertThat(SpokenTextPolicy.spoken(" \n ")).isEmpty();
    }

    /** The shape that authors and the test generator use for VSTEP Part 3. */
    @Test
    void aTopicHasIdeasAndQuestions() {
        assertThat(
                        SpokenTextPolicy.topic(
                                """
                                **Reading** has many benefits.

                                - Improves *memory*
                                * Reduces stress
                                • Your own idea

                                1. Who reads most?
                                2) Do e-books replace paper books?
                                """))
                .isEqualTo(
                        new Topic(
                                "Reading has many benefits.",
                                List.of("Improves memory", "Reduces stress", "Your own idea"),
                                List.of("Who reads most?", "Do e-books replace paper books?")));
    }

    @Test
    void aCueCardKeepsItsIntroduction() {
        var topic = SpokenTextPolicy.topic("Describe a trip.\n\nYou should say:\n\n- where\n- why");
        assertThat(topic.statement()).isEqualTo("Describe a trip. You should say:");
        assertThat(topic.ideas()).containsExactly("where", "why");
    }
}
