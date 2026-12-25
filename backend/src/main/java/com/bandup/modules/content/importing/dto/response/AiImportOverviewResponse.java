package com.bandup.modules.content.importing.dto.response;

import com.bandup.modules.billing.api.dto.FeatureAccess;

import io.swagger.v3.oas.annotations.media.Schema;

public record AiImportOverviewResponse(
        @Schema(description = "False when this server has no AI") boolean enabled,
        @Schema(
                        types = {"object", "null"},
                        description = "Null for administrators, who have no limit")
                FeatureAccess access,
        @Schema(
                        types = {"object", "null"},
                        description = "Your import that runs or failed last, null when neither")
                AiImportResponse latest) {}
