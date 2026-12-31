package com.bandup.modules.vocabulary.entity;

import java.util.List;

/**
 * What is known about a word without asking the learner.
 *
 * @param ipa of exactly this form, may be null
 * @param senses the one to use first, each meaning once
 */
public record WordEntry(String ipa, List<Sense> senses) {
    public static final WordEntry UNKNOWN = new WordEntry(null, List.of());

    /**
     * @param partOfSpeech may be null
     * @param fromDictionary and not from a card in the library
     */
    public record Sense(String partOfSpeech, String meaningVi, boolean fromDictionary) {}
}
