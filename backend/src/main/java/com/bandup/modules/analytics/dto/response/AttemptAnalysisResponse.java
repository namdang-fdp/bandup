package com.bandup.modules.analytics.dto.response;

import com.bandup.modules.analytics.enumType.AnalysisStatus;
import com.bandup.modules.analytics.enumType.Confidence;
import com.bandup.modules.analytics.enumType.Confirmation;
import com.bandup.modules.analytics.enumType.Sign;
import com.bandup.modules.analytics.enumType.Skill;

import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Empty while PENDING. Only listening and reading questions are in it. */
public record AttemptAnalysisResponse(
        UUID attemptId, AnalysisStatus status, Confirmation confirmation, List<Signal> signals) {
    @Schema(name = "QuestionSignalResponse")
    public record Signal(
            UUID questionId,
            Skill skill,
            boolean correct,
            @Schema(
                            types = {"string", "null"},
                            description = "Null for a blank answer, or when too little is known")
                    Confidence inferred,
            @Schema(
                            types = {"string", "null"},
                            description = "What the learner said. It wins over the guess")
                    Confidence confirmed,
            List<Sign> signs,
            int changeCount,
            int revisitCount,
            @Schema(types = {"integer", "null"}) Integer totalTimeMs,
            @Schema(
                            types = {"integer", "null"},
                            description = "The learner's own usual time for this type")
                    Integer medianMs) {}
}
