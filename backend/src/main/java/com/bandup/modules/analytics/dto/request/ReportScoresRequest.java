package com.bandup.modules.analytics.dto.request;

import com.bandup.modules.analytics.enumType.ExamCode;
import com.bandup.modules.analytics.enumType.Skill;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** Scores of one exam. They replace what the learner said about this exam before. */
public record ReportScoresRequest(
        @NotNull ExamCode exam,
        @NotNull @Schema(description = "Not in the future and at most two years ago")
                LocalDate takenOn,
        @NotEmpty @Size(max = 4) @Schema(description = "Each skill at most once")
                List<@NotNull @Valid Score> scores) {
    @Schema(name = "ReportedScoreRequest")
    public record Score(
            @NotNull Skill skill,
            @NotNull
                    @Digits(integer = 2, fraction = 1)
                    @Schema(description = "In steps of 0.5. VSTEP: 0 to 10. IELTS: 1 to 9")
                    BigDecimal score) {}
}
