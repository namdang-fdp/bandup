package com.bandup.modules.vocabulary.entity;

import java.util.List;
import java.util.UUID;

/**
 * Words of one attempt that AI is asked about.
 *
 * @param wordIds the saved words, in the order of the input
 * @param input all the model gets to read; nothing about the learner
 */
public record WordWork(UUID userId, List<UUID> wordIds, Input input) {
    public record Input(List<Word> words) {}

    public record Word(String word, String sentence) {}
}
