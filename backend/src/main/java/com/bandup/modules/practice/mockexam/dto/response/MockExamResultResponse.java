package com.bandup.modules.practice.mockexam.dto.response;

import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.scoring.dto.response.OverallScoreResponse;
import com.bandup.modules.practice.scoring.dto.response.ScoreResponse;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record MockExamResultResponse(
        UUID id,
        UUID testId,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when the test no longer exists")
                String testTitle,
        ExamCode examCode,
        Instant startedAt,
        Instant submittedAt,
        @Schema(description = "The learner knew this test, so the scores may be too high")
                boolean takenBefore,
        @Schema(description = "Whole skills in the order of the exam") List<ScoreResponse> scores,
        @Schema(description = "Skills without a score so far") List<Skill> missing,
        @Schema(
                        types = {"object", "null"},
                        description = "Null until all four skills have a score")
                OverallScoreResponse overall,
        MockExamSpeakingResponse speaking) {}
