package com.bandup.modules.practice.mockexam.dto.response;

import com.bandup.modules.practice.mockexam.enumType.ExamSpeakingAccess;
import com.bandup.modules.practice.mockexam.enumType.ExamSpeakingState;
import com.bandup.modules.practice.speaking.enumType.EndReason;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** The speaking part of an exam whose papers are handed in. */
public record MockExamSpeakingResponse(
        ExamSpeakingState state,
        @Schema(description = "Whether the room can be opened, and if not, why")
                ExamSpeakingAccess access,
        @Schema(description = "The room opens until then") Instant deadlineAt,
        @Schema(
                        types = {"string", "null"},
                        description = "The latest speaking session")
                UUID sessionId,
        @Schema(
                        types = {"string", "null"},
                        description = "Why the latest session is over")
                EndReason endReason) {}
