package com.bandup.modules.practice.scoring.entity;

import java.util.List;

/** Every quote is an exact piece of the essay. The upgrade can be null. */
public record GradingFeedback(
        String summary,
        List<String> strengths,
        List<Correction> corrections,
        Upgrade upgrade,
        List<Phrase> phrases,
        List<String> ignored) {
    public GradingFeedback {
        // Gradings from before BAND-81 were stored without it.
        if (ignored == null) ignored = List.of();
    }

    public record Correction(String quote, String replacement, String explanation) {}

    public record Upgrade(String quote, String text, String explanation) {}

    public record Phrase(String phrase, String meaning) {}
}
