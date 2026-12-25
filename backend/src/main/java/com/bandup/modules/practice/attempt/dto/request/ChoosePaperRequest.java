package com.bandup.modules.practice.attempt.dto.request;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record ChoosePaperRequest(
        @Schema(
                        types = {"string", "null"},
                        description = "A published VSTEP test of one part; null for none")
                UUID testId) {}
