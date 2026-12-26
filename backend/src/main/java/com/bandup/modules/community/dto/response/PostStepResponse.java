package com.bandup.modules.community.dto.response;

import com.bandup.modules.community.enumType.PostReviewAction;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

public record PostStepResponse(
        UUID id,
        PostReviewAction action,
        @Schema(
                        types = {"string", "null"},
                        description = "Why it was returned or taken down")
                String note,
        @Schema(
                        types = {"string", "null"},
                        description = "For reviewers only; authors do not learn who decided")
                String actorName,
        Instant createdAt) {}
