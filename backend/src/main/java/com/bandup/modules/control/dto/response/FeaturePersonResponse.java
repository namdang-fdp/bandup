package com.bandup.modules.control.dto.response;

import com.bandup.modules.control.enumType.Feature;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/** An end in the past means the person no longer counts. */
public record FeaturePersonResponse(
        Feature feature,
        UUID userId,
        @Schema(
                        types = {"string", "null"},
                        format = "date-time")
                Instant endsAt,
        @Schema(types = {"string", "null"}) String note,
        Instant createdAt) {}
