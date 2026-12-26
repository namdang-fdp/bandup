package com.bandup.modules.room.dto.response;

import com.bandup.modules.room.enumType.ReactionKind;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** The same for every reader, so the socket can send one text to all. */
public record MessageResponse(
        UUID id,
        UUID clientId,
        UUID userId,
        @Schema(
                        description = "Null when the account is gone",
                        types = {"string", "null"})
                String displayName,
        @Schema(
                        description = "Null when deleted",
                        types = {"string", "null"})
                String content,
        @Schema(types = {"object", "null"}) Quote replyTo,
        List<Reaction> reactions,
        Instant createdAt,
        @Schema(types = {"string", "null"}) Instant editedAt,
        boolean deleted) {
    /** The message this one answers. */
    @Schema(name = "MessageQuoteResponse")
    public record Quote(
            UUID id,
            @Schema(types = {"string", "null"}) String displayName,
            @Schema(
                            description = "Null when deleted or not for the reader",
                            types = {"string", "null"})
                    String content) {}

    @Schema(name = "MessageReactionResponse")
    public record Reaction(ReactionKind kind, List<UUID> userIds) {}
}
