package com.bandup.modules.room.dto.response;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record AdminAlleyResponse(UUID id, Instant createdAt, List<Person> people) {
    @Schema(name = "StrollerResponse")
    public record Person(
            UUID userId,
            @Schema(types = {"string", "null"}) String displayName,
            Instant joinedAt) {}
}
