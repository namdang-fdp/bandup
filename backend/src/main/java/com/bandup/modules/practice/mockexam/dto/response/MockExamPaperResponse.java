package com.bandup.modules.practice.mockexam.dto.response;

import com.bandup.modules.content.api.dto.TestPaper;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** The questions of the open skill. Recordings have no link here: each one is started once. */
public record MockExamPaperResponse(
        UUID examId,
        TestPaper paper,
        @Schema(description = "In the order they are played") List<Recording> recordings) {

    @Schema(name = "MockExamRecording")
    public record Recording(
            UUID mediaId,
            UUID sectionId,
            @Schema(
                            types = {"string", "null"},
                            description = "Null before it was started")
                    Instant startedAt) {}
}
