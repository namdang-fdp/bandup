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

public record TestSummaryResponse(
        UUID id,
        ExamCode examCode,
        TestKind kind,
        String title,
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
        @Schema(types = {"string", "null"}) String book,
        @Schema(types = {"integer", "null"}) Integer bookTest) {}
