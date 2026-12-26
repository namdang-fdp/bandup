package com.bandup.modules.content.generation.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;

public record GenerationOverviewResponse(
        @Schema(description = "False when this server has no AI") boolean enabled,
        @Schema(
                        types = {"integer", "null"},
                        description =
                                "Uses left today in Vietnam. Null for administrators, who have no limit")
                Integer left,
        @Schema(description = "Uses for one day") int quota,
        @Schema(
                        types = {"object", "null"},
                        description = "Your generation that runs or failed last, null when neither")
                GenerationResponse latest) {}
