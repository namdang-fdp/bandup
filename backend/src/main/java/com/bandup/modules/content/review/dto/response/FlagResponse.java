package com.bandup.modules.content.review.dto.response;

import com.bandup.modules.content.catalog.enumType.TestStatus;
import com.bandup.modules.content.review.enumType.FlagReason;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** One open report for reviewers. Who sent it is nobody's business here. */
public record FlagResponse(
        UUID id,
        UUID testId,
        String testTitle,
        TestStatus testStatus,
        @Schema(description = "The author of the test") UUID testCreatedBy,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when the whole test is meant")
                UUID questionId,
        @Schema(types = {"string", "null"}) String partCode,
        @Schema(types = {"integer", "null"}) Integer questionNumber,
        FlagReason reason,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "Plain text of a learner. Null on a test you wrote yourself, or are taking as a mock exam")
                String note,
        @Schema(
                        types = {"string", "null"},
                        description =
                                "The package the test came in; its other tests may have the same mistake")
                UUID packageId,
        @Schema(types = {"string", "null"}) String packageTitle,
        @Schema(description = "A newer version of the test was published") boolean replaced,
        Instant createdAt) {}
