package com.bandup.modules.practice.listening.entity;

import java.util.List;

/** What ai-service found out about a clip: one entry per sentence, in order. */
public record ClipPreparation(int durationMs, boolean timed, List<Sentence> sentences) {
    public record Sentence(Integer startMs, Integer endMs, String translation, List<String> ipa) {
        private boolean fits(int wordCount) {
            boolean times =
                    startMs == null
                            ? endMs == null
                            : endMs != null && startMs >= 0 && endMs > startMs;
            return times && ipa != null && ipa.size() == wordCount;
        }
    }

    /** Whether it can be stored for sentences with these numbers of words. */
    public boolean fits(List<Integer> wordCounts) {
        if (durationMs <= 0 || sentences == null || sentences.size() != wordCounts.size())
            return false;
        for (int i = 0; i < wordCounts.size(); i++)
            if (sentences.get(i) == null || !sentences.get(i).fits(wordCounts.get(i))) return false;
        return true;
    }
}
