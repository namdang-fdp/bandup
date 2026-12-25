package com.bandup.modules.practice.listening.policy;

import static org.assertj.core.api.Assertions.assertThat;

import com.bandup.modules.practice.listening.enumType.Difficulty;

import org.junit.jupiter.api.Test;

import java.util.HashSet;
import java.util.List;
import java.util.UUID;

class GivenWordsPolicyTest {
    private static final UUID CLIP = UUID.fromString("0194f000-0000-7000-8000-000000000001");

    private static List<Integer> given(int index, int words, Difficulty difficulty) {
        return GivenWordsPolicy.positions(CLIP, index, words, difficulty);
    }

    @Test
    void leavesSomethingToWrite() {
        for (int words = 1; words <= 300; words++) {
            var easy = given(3, words, Difficulty.EASY);
            var medium = given(3, words, Difficulty.MEDIUM);
            assertThat(easy).hasSize(words / 2).isSorted().doesNotHaveDuplicates();
            assertThat(medium).hasSize(words / 4).isSorted();
            assertThat(easy).allMatch(position -> position >= 0).containsAll(medium);
            if (!easy.isEmpty()) assertThat(easy.getLast()).isLessThan(words);
            assertThat(given(3, words, Difficulty.HARD)).isEmpty();
        }
    }

    @Test
    void isFixedForASentenceAndDiffersBetweenThem() {
        assertThat(given(0, 12, Difficulty.EASY)).isEqualTo(given(0, 12, Difficulty.EASY));
        var choices = new HashSet<List<Integer>>();
        for (int index = 0; index < 10; index++) choices.add(given(index, 12, Difficulty.EASY));
        assertThat(choices).hasSizeGreaterThan(5);
    }
}
