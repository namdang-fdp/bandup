package com.bandup.modules.practice.attempt.dto.response;

import com.bandup.modules.practice.attempt.enumType.FlagReason;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** The report a learner has open. It says nothing about the question itself. */
public record AttemptFlagResponse(
        UUID id,
        @Schema(
                        types = {"string", "null"},
                        description = "Null when the whole test is meant")
                UUID questionId,
        FlagReason reason,
        Instant createdAt) {}
