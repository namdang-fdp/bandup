package com.bandup.modules.intake.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record IntakeTypeResponse(
        @Schema(example = "TEST") String code,
        @Schema(description = "Whether you may send it") boolean allowed,
        @Schema(description = "Only a bulk token of an administrator may send it")
                boolean bulkOnly) {}
