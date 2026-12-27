package com.bandup.modules.content.catalog.dto.response;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestDifficulty;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestTopic;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** What a learner sees before starting: the shape of the test, none of its questions. */
public record TestOverviewResponse(
        UUID id,
        ExamCode examCode,
        TestKind kind,
        String title,
        @Schema(types = {"string", "null"}) String description,
        Integer durationSeconds,
        List<Skill> skills,
        Instant publishedAt,
        @Schema(types = {"string", "null"}) TestTopic topic,
        @Schema(types = {"string", "null"}) TestDifficulty difficulty,
        @Schema(description = "Written by AI, then checked by a person") boolean aiGenerated,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "The uploaded picture of its first part with one. Signed; works for one hour")
                String coverUrl,
        List<Section> sections) {

    @Schema(name = "TestOverviewSection")
    public record Section(
            UUID id,
            Skill skill,
            String partCode,
            @Schema(types = {"string", "null"}) String title,
            @Schema(types = {"integer", "null"}) Integer durationSeconds,
            int questionCount) {}
}
