package com.bandup.modules.identity.dto.response;

import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** All that other learners may see. Never add scores, tests, goals, exam dates or emails. */
public record PublicPageResponse(
        UUID id,
        String handle,
        String displayName,
        @Schema(
                        types = {"string", "null"},
                        description = "Works for five minutes; null without a picture")
                String avatarUrl,
        @Schema(
                        types = {"string", "null"},
                        description = "Works for five minutes; null without a cover")
                String coverUrl,
        @Schema(types = {"string", "null"}) String bio,
        @Schema(description = "Year and month only", example = "2026-12") String joinedMonth) {}
