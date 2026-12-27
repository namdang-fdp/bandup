package com.bandup.modules.monitor.dto.response;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record PersonResponse(
        PersonRowResponse person,
        List<Device> devices,
        @Schema(description = "Days with a visit, the oldest first") List<Day> days,
        @Schema(description = "The latest first") List<Stay> stays) {
    public record Device(String name, Instant signedInAt, Instant renewedAt) {}

    public record Day(LocalDate day, long seconds) {}

    public record Stay(String page, Instant startedAt, long seconds) {}
}
