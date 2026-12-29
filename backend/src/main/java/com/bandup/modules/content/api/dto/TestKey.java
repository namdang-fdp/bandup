package com.bandup.modules.content.api.dto;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/** Everything {@link TestPaper} hides from learners, and the passage it is about. */
public record TestKey(List<Section> sections) {
    public record Section(UUID id, String passage, String transcript, List<Group> groups) {}

    public record Group(UUID id, String transcript, List<Question> questions) {}

    /**
     * The shape is ONE, MANY, TEXT or OPEN. Answers are option keys, or for TEXT every accepted
     * spelling.
     */
    public record Question(
            UUID id,
            String shape,
            List<String> answers,
            BigDecimal points,
            String explanationVi,
            String explanationEn) {}
}
