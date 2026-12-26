package com.bandup.modules.vocabulary.dto.response;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** A deck in the queue of reviewers. */
public record WaitingDeckResponse(
        UUID id,
        String title,
        int itemCount,
        String coverTerm,
        @Schema(
                        types = {"string", "null"},
                        description = "The uploaded picture. Signed; works for one hour")
                String coverUrl,
        @Schema(types = {"string", "null"}) String ownerName,
        @Schema(description = "You made it") boolean own,
        @Schema(
                        types = {"string", "null"},
                        description = "The package it came in")
                UUID packageId,
        @Schema(types = {"string", "null"}) String packageTitle,
        Instant submittedAt) {}
