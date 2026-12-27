package com.bandup.modules.monitor.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

/** Times are estimated from groups, except the longest. */
public record RouteUseResponse(
        String method,
        String route,
        long calls,
        @Schema(description = "Answered 4xx") long refused,
        @Schema(description = "Answered 5xx") long failed,
        long averageMs,
        long p50Ms,
        long p95Ms,
        long maxMs) {}
