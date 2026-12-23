package com.bandup.modules.content.importing.dto.response;

import com.bandup.modules.content.catalog.dto.response.TestDraftResponse;

import io.swagger.v3.oas.annotations.media.Schema;

public record ImportTestResponse(
        @Schema(description = "False when you imported the same content before") boolean created,
        TestDraftResponse test) {}
