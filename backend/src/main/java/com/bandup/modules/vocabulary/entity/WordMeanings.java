package com.bandup.modules.vocabulary.entity;

import java.util.List;

/** What ai-service answers: one meaning per word, in order. */
public record WordMeanings(List<Meaning> meanings) {
    /**
     * @param ipa null when the dictionary does not have it
     */
    public record Meaning(String meaning, String partOfSpeech, String ipa) {}

    public boolean fits(int words) {
        return meanings != null
                && meanings.size() == words
                && meanings.stream().noneMatch(one -> one == null || one.meaning() == null);
    }
}
