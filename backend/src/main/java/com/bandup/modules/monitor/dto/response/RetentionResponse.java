package com.bandup.modules.monitor.dto.response;

import java.time.LocalDate;
import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** People who joined in one week, and how many of them came in that week and in each one after. */
public record RetentionResponse(
        @Schema(description = "Its Monday") LocalDate week, int joined, List<Integer> back) {}
