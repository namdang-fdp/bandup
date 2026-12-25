package com.bandup.modules.vocabulary.entity;

import java.util.UUID;

/** Everything the AI service gets for one answer. A retry sends exactly the same. */
public record IdeaWork(UUID userId, Input input) {
    public record Input(String question, String answer, String level, String language) {}
}
