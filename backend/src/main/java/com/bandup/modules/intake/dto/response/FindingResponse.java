package com.bandup.modules.intake.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

@Schema(description = "Something the machine noticed. code is stable")
public record FindingResponse(
        @Schema(description = "The item was refused because of it") boolean blocking,
        String code,
        @Schema(types = {"string", "null"}) String part,
        @Schema(
                        types = {"integer", "null"},
                        description = "Counted from 0 within the part")
                Integer group,
        @Schema(
                        types = {"integer", "null"},
                        description = "The number printed in the test")
                Integer question,
        @Schema(types = {"string", "null"}) String text,
        @Schema(
                        types = {"string", "null"},
                        description = "Other content it is about")
                UUID contentId) {}
