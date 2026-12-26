package com.bandup.modules.content.catalog.dto.response;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** One row of the lists for authors and reviewers. */
public record ManagedTestResponse(
        UUID id,
        ExamCode examCode,
        TestKind kind,
        String title,
        TestStatus status,
        SourceType sourceType,
        @Schema(types = {"string", "null"}) UUID derivedFromTestId,
        List<Skill> skills,
        UUID createdBy,
        @Schema(types = {"string", "null"}) String createdByName,
        @Schema(
                        types = {"object", "null"},
                        description = "Null until the test is submitted")
                LastReviewResponse lastReview,
        Instant createdAt,
        @Schema(types = {"string", "null"}) Instant publishedAt,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "The uploaded picture of its first part with one. Signed; works for one hour")
                String coverUrl) {}
