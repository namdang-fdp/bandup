package com.bandup.modules.practice.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.policy.TranslationPolicy.Line;

import org.junit.jupiter.api.Test;

import java.util.Arrays;
import java.util.List;
import java.util.stream.IntStream;

class TranslationPolicyTest {
    private static Line line(int index, int length) {
        return new Line(index, "a".repeat(length));
    }

    private static List<List<Integer>> places(int tries, Line... lines) {
        return TranslationPolicy.groups(List.of(lines), tries).stream()
                .map(group -> group.stream().map(Line::index).toList())
                .toList();
    }

    @Test
    void fillsARequestUpToTheLimitOfTheService() {
        assertThat(places(0, line(0, 1500), line(1, 1500), line(2, 1)))
                .containsExactly(List.of(0, 1), List.of(2));
        var many = IntStream.range(0, 101).mapToObj(i -> line(i, 1)).toArray(Line[]::new);
        assertThat(places(0, many)).extracting(List::size).containsExactly(100, 1);
        assertThat(places(0)).isEmpty();
    }

    @Test
    void takesLessTogetherAfterARefusal() {
        for (int tries = 1; tries < TranslationPolicy.MAX_TRIES; tries++)
            assertThat(places(tries, line(0, 300), line(1, 300), line(2, 1), line(3, 2000)))
                    .containsExactly(List.of(0, 1), List.of(2), List.of(3));
    }

    /** Otherwise what was refused would be sent, and paid, again together with other sentences. */
    @Test
    void theRestIsCutAsBefore() {
        Line[] all = {line(0, 1600), line(1, 1600), line(2, 1600), line(3, 100)};
        assertThat(places(0, all)).containsExactly(List.of(0), List.of(1), List.of(2, 3));
        assertThat(places(0, all[0], all[2], all[3])).containsExactly(List.of(0), List.of(2, 3));
        // Both would fit into one request.
        assertThat(places(0, line(0, 100), line(2, 100))).containsExactly(List.of(0), List.of(2));
    }

    @Test
    void losesNoSentence() {
        var lines = Arrays.asList(line(3, 4000), line(4, 10), line(9, 3001));
        assertThat(TranslationPolicy.groups(lines, 0).stream().flatMap(List::stream))
                .containsExactlyElementsOf(lines);
    }
}
