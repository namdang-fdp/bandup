package com.bandup.modules.monitor.dto.response;

import java.time.Instant;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record SystemResponse(
        @Schema(description = "When the backend started") Instant startedAt,
        @Schema(types = {"string", "null"}) Instant builtAt,
        long databaseBytes,
        @Schema(description = "Whether alerts reach Discord") boolean discord,
        List<Service> services,
        Jobs jobs) {
    public record Service(
            String name,
            @Schema(description = "UP, DOWN, or OFF when it is not set up") String state,
            long ms) {}

    public record Jobs(long waiting, long running, long failed, long succeeded) {}
}
