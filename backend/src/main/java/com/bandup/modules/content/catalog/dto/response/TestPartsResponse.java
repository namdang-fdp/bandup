package com.bandup.modules.content.catalog.dto.response;

import com.bandup.modules.content.catalog.enumType.QuestionType;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestTopic;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** One published test as a list of parts to practise. */
public record TestPartsResponse(
        UUID testId,
        String title,
        @Schema(types = {"string", "null"}) String coverUrl,
        List<Part> parts) {
    @Schema(name = "TestPartResponse")
    public record Part(
            UUID sectionId,
            Skill skill,
            String partCode,
            @Schema(types = {"string", "null"}) String title,
            @Schema(types = {"string", "null"}) TestTopic topic,
            @Schema(types = {"integer", "null"}) Integer durationSeconds,
            List<QuestionType> questionTypes) {}
}
