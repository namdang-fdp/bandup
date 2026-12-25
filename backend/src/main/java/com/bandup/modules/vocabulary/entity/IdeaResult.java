package com.bandup.modules.vocabulary.entity;

import java.util.List;

/** What the AI service returns for one answer. */
public record IdeaResult(
        int promptVersion,
        String praise,
        List<IdeaFeedback.Segment> segments,
        IdeaFeedback.Version sample,
        IdeaFeedback.Version upgrade,
        List<Missing> missing) {
    public record Missing(String vietnamese, String english) {}

    public IdeaFeedback feedback() {
        return new IdeaFeedback(praise, segments, sample, upgrade);
    }
}
