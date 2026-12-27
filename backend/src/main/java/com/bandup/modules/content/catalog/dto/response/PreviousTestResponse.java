package com.bandup.modules.content.catalog.dto.response;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.SourceType;
import com.bandup.modules.content.catalog.enumType.TestDifficulty;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestTopic;

import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** What a submitted test can be compared with. Both are null for a first submission. */
public record PreviousTestResponse(
        @Schema(
                        types = {"object", "null"},
                        description =
                                "The submission before this one, only while the test is in review. Null when it was submitted before BandUp kept them")
                Version submission,
        @Schema(
                        types = {"object", "null"},
                        description = "The published test this one is a new version of")
                Version original) {

    @Schema(name = "PreviousTestVersion")
    public record Version(
            @Schema(description = "When it was submitted, or published for the original")
                    Instant at,
            ExamCode examCode,
            TestKind kind,
            String title,
            @Schema(types = {"string", "null"}) String description,
            @Schema(types = {"integer", "null"}) Integer durationSeconds,
            SourceType sourceType,
            @Schema(types = {"string", "null"}) String sourceRef,
            @Schema(types = {"string", "null"}) TestTopic topic,
            @Schema(types = {"string", "null"}) TestDifficulty difficulty,
            List<TestDraftResponse.Section> sections) {}
}
