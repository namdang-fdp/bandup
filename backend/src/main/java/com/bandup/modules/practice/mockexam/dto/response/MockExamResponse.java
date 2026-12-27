package com.bandup.modules.practice.mockexam.dto.response;

import com.bandup.modules.practice.attempt.dto.response.AttemptResponse;
import com.bandup.modules.practice.enumType.ExamCode;
import com.bandup.modules.practice.enumType.Skill;
import com.bandup.modules.practice.mockexam.enumType.MockExamStage;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** Where an exam stands, enough to carry on after a reload. */
public record MockExamResponse(
        UUID id,
        UUID testId,
        String testTitle,
        ExamCode examCode,
        MockExamStage stage,
        @Schema(description = "Count down from this, not from the clock of the device")
                Instant serverNow,
        Instant startedAt,
        @Schema(types = {"string", "null"}) Instant submittedAt,
        @Schema(
                        types = {"string", "null"},
                        description = "The open skill, or the one after the break")
                Skill skill,
        @Schema(
                        types = {"string", "null"},
                        description = "In the future during a break")
                Instant startsAt,
        @Schema(types = {"string", "null"}) Instant deadlineAt,
        @Schema(description = "The parts of the open skill with what was saved")
                List<AttemptResponse.Section> sections,
        @Schema(
                        types = {"object", "null"},
                        description = "Null until the papers are handed in")
                MockExamSpeakingResponse speaking) {}
