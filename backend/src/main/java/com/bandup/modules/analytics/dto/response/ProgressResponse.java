package com.bandup.modules.analytics.dto.response;

import com.bandup.modules.analytics.enumType.ExamCode;
import com.bandup.modules.analytics.enumType.ReadinessStatus;
import com.bandup.modules.analytics.enumType.Skill;
import com.bandup.modules.analytics.enumType.WeakStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Skills without any submitted attempt are left out. */
public record ProgressResponse(
        ExamCode exam,
        @Schema(description = "Exams with at least one submitted attempt") List<ExamCode> exams,
        List<SkillProgress> skills) {
    @Schema(name = "SkillProgressResponse")
    public record SkillProgress(
            Skill skill,
            @Schema(description = "Attempts that took the whole skill, oldest first")
                    List<Point> points,
            @Schema(
                            types = {"number", "null"},
                            description = "Share of sure answers in the last five attempts, 0 to 1")
                    BigDecimal sureRatio,
            @Schema(
                            types = {"object", "null"},
                            description = "Null for writing, which has no right and wrong")
                    Weak weak,
            @Schema(
                            types = {"object", "null"},
                            description = "Null without a goal")
                    Readiness readiness) {}

    @Schema(name = "ProgressPointResponse")
    public record Point(
            UUID attemptId,
            Instant submittedAt,
            BigDecimal score,
            @Schema(types = {"number", "null"}) BigDecimal sureRatio) {}

    /** While MISSING, the part that needs the least. */
    @Schema(name = "WeakPartResponse")
    public record Weak(
            WeakStatus status,
            @Schema(types = {"string", "null"}) String partCode,
            int right,
            int total,
            int moreQuestions,
            int moreAttempts) {}

    @Schema(name = "ReadinessResponse")
    public record Readiness(
            ReadinessStatus status,
            @Schema(description = "The score to reach") BigDecimal score,
            int moreTests,
            @Schema(
                            types = {"number", "null"},
                            description = "Over the tests that count")
                    BigDecimal sureRatio) {}
}
