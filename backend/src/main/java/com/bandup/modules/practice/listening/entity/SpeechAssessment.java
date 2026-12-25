package com.bandup.modules.practice.listening.entity;

import com.bandup.modules.practice.listening.enumType.SpokenWordStatus;

import java.util.List;
import java.util.stream.Stream;

/** What ai-service says about one recording. Stored as it is; it holds no audio. */
public record SpeechAssessment(
        boolean heard,
        Integer score,
        Integer accuracy,
        Integer fluency,
        Integer completeness,
        Integer prosody,
        List<Word> words) {
    public record Word(
            Integer index,
            String text,
            SpokenWordStatus status,
            Integer score,
            Integer startMs,
            Integer endMs,
            List<Phoneme> phonemes) {}

    public record Phoneme(String ipa, int score, String heard) {}

    /** Whether it can be shown and stored for a sentence of {@code wordCount} words. */
    public boolean fits(int wordCount) {
        if (words == null) return false;
        if (!heard) return true;
        return score != null
                && Stream.of(score, accuracy, fluency, completeness, prosody)
                        .allMatch(SpeechAssessment::inRange)
                && words.stream().allMatch(word -> fits(word, wordCount));
    }

    private static boolean fits(Word word, int wordCount) {
        return word != null
                && word.text() != null
                && word.status() != null
                && inRange(word.score())
                && (word.index() == null || word.index() >= 0 && word.index() < wordCount)
                && word.phonemes() != null
                && word.phonemes().stream()
                        .allMatch(sound ->
                                sound != null && sound.ipa() != null && inRange(sound.score()));
    }

    private static boolean inRange(Integer score) {
        return score == null || score >= 0 && score <= 100;
    }
}
