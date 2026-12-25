package com.bandup.modules.practice.listening.policy;

import com.bandup.modules.practice.listening.enumType.Difficulty;

import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/** Chooses the words a learner need not write. The same sentence always gets the same ones. */
public final class GivenWordsPolicy {
    private GivenWordsPolicy() {}

    /** Positions in order. At least one word is left to write. */
    public static List<Integer> positions(
            UUID clipId, int index, int wordCount, Difficulty difficulty) {
        int count =
                switch (difficulty) {
                    case EASY -> wordCount / 2;
                    case MEDIUM -> wordCount / 4;
                    case HARD -> 0;
                };
        var positions = IntStream.range(0, wordCount).boxed().collect(Collectors.toList());
        Collections.shuffle(positions, new Random(31L * clipId.hashCode() + index));
        return positions.stream().limit(count).sorted().toList();
    }
}
