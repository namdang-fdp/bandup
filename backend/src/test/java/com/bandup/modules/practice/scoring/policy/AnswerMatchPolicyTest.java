package com.bandup.modules.practice.scoring.policy;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.math.BigDecimal;
import java.util.List;

class AnswerMatchPolicyTest {
    private static BigDecimal typed(String key, String text) {
        return AnswerMatchPolicy.points(
                "TEXT", List.of("something else", key), BigDecimal.ONE, List.of(), text);
    }

    private static BigDecimal picked(String shape, List<String> key, String... choices) {
        return AnswerMatchPolicy.points(
                shape, key, BigDecimal.valueOf(key.size()), List.of(choices), null);
    }

    /** The rules of the backend this replaces. */
    @ParameterizedTest
    @CsvSource(
            quoteCharacter = '|',
            delimiter = ';',
            value = {
                "the library; | The  Library |",
                "1000; 1,000",
                "cooperate; co-operate",
                "dont know; Don't know!",
                "10.30; 10:30",
                "10:30 am; 10.30 a.m.",
                "20; £20"
            })
    void matchesLikeBefore(String key, String text) {
        assertThat(typed(key, text)).isEqualByComparingTo("1");
        assertThat(typed(text, key)).isEqualByComparingTo("1");
    }

    /** Three mistakes of the old rules: it dropped decimal points and accents. */
    @Test
    void fixesTheOldMistakes() {
        assertThat(typed("35", "3.5")).isZero();
        assertThat(typed("5", ".5")).isZero();
        assertThat(typed("café", "cafe")).isEqualByComparingTo("1");
        assertThat(typed("cafe", "CAFÉ")).isEqualByComparingTo("1");
        assertThat(typed("?", "?!")).isZero();
    }

    @Test
    void wrongOrMissingTextEarnsNothing() {
        assertThat(typed("library", "libary")).isZero();
        assertThat(typed("library", "the library")).isZero();
        assertThat(typed("library", "")).isZero();
        assertThat(typed("library", null)).isZero();
    }

    @Test
    void oneOptionOnly() {
        assertThat(picked("ONE", List.of("B"), "B")).isEqualByComparingTo("1");
        assertThat(picked("ONE", List.of("B"), "A")).isZero();
        assertThat(picked("ONE", List.of("B"), "A", "B")).isZero();
        assertThat(picked("ONE", List.of("B"))).isZero();
    }

    @Test
    void eachOfSeveralOptionsCounts() {
        var key = List.of("A", "C");
        assertThat(picked("MANY", key, "C", "A")).isEqualByComparingTo("2");
        assertThat(picked("MANY", key, "A", "D")).isEqualByComparingTo("1");
        assertThat(picked("MANY", key, "A")).isEqualByComparingTo("1");
        assertThat(picked("MANY", key, "A", "A")).isEqualByComparingTo("1");
        assertThat(picked("MANY", key, "A", "B", "C")).isZero();
        assertThat(picked("MANY", key)).isZero();
    }

    @Test
    void wordBankIsPicked() {
        assertThat(picked("TEXT", List.of("B"), "B")).isEqualByComparingTo("1");
        assertThat(picked("TEXT", List.of("B"), "C")).isZero();
    }

    @Test
    void writingIsNotGradedHere() {
        assertThat(
                        AnswerMatchPolicy.points(
                                "OPEN", List.of(), BigDecimal.TWO, List.of(), "Dear Sir"))
                .isNull();
    }
}
