package com.bandup.modules.intake.dto.response;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

public record PackageCheckResponse(List<Item> items) {
    @Schema(name = "PackageCheckItemResponse")
    public record Item(
            String ref,
            @Schema(description = "false: this item would be refused") boolean accepted,
            List<FindingResponse> findings) {}
}
