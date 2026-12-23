package com.bandup.modules.practice.attempt.dto.response;

import com.bandup.modules.practice.attempt.enumType.AttemptMode;
import com.bandup.modules.practice.attempt.enumType.AttemptStatus;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Enough to carry on where the learner stopped. It never tells whether an answer is right. */
public record AttemptResponse(
        UUID id,
        UUID testId,
        ExamCode examCode,
        AttemptMode mode,
        AttemptStatus status,
        Instant startedAt,
        @Schema(
                        types = {"string", "null"},
                        description = "Null without a time limit")
                Instant deadlineAt,
        @Schema(types = {"string", "null"}) Instant submittedAt,
        List<Section> sections) {

    @Schema(name = "AttemptSection")
    public record Section(UUID sectionId, Skill skill, String partCode, List<Answer> answers) {}

    @Schema(name = "SavedAnswer")
    public record Answer(
            UUID questionId,
            List<String> choices,
            @Schema(types = {"string", "null"}) String text,
            boolean markedForReview,
            @Schema(
                            types = {"string", "null"},
                            description = "Null when not answered")
                    Instant answeredAt) {}
}
