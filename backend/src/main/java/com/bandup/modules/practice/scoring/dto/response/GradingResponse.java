package com.bandup.modules.practice.scoring.dto.response;

import com.bandup.modules.practice.scoring.enumType.GradingStatus;
import com.bandup.modules.practice.scoring.enumType.WritingCriterion;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** The AI grading of one essay. Scores are estimates. */
public record GradingResponse(
        @Schema(description = "FAILED gave the use back; ask again to retry") GradingStatus status,
        @Schema(
                        types = {"number", "null"},
                        description = "The mean of the criteria, null until SUCCEEDED")
                BigDecimal score,
        @Schema(description = "10 for VSTEP, 9 for IELTS") BigDecimal maxScore,
        @Schema(description = "Empty until SUCCEEDED") List<Criterion> criteria,
        @Schema(
                        types = {"object", "null"},
                        description = "Null until SUCCEEDED")
                Feedback feedback,
        Instant requestedAt,
        @Schema(types = {"string", "null"}) Instant completedAt) {

    @Schema(name = "GradingCriterion")
    public record Criterion(WritingCriterion code, BigDecimal score, String comment) {}

    @Schema(name = "GradingFeedback", description = "In the explanation language of the learner")
    public record Feedback(
            String summary,
            List<String> strengths,
            @Schema(description = "In the order of the essay") List<Correction> corrections,
            @Schema(types = {"object", "null"}) Upgrade upgrade,
            List<Phrase> phrases,
            @Schema(
                            description =
                                    "Exact pieces of the essay that were not graded or counted, as"
                                            + " they read like messages to the examiner")
                    List<String> ignored) {}

    @Schema(name = "GradingCorrection")
    public record Correction(
            @Schema(description = "An exact piece of the essay") String quote,
            String replacement,
            String explanation) {}

    @Schema(name = "GradingUpgrade", description = "One passage, written about one level better")
    public record Upgrade(
            @Schema(description = "An exact piece of the essay") String quote,
            String text,
            String explanation) {}

    @Schema(name = "GradingPhrase")
    public record Phrase(
            String phrase, @Schema(description = "Always in Vietnamese") String meaning) {}
}
