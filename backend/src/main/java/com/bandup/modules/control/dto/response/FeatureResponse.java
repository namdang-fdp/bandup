package com.bandup.modules.control.dto.response;

import com.bandup.modules.control.enumType.Feature;
import com.bandup.modules.control.enumType.FeatureLevel;

import java.time.Instant;
import java.util.UUID;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * @param people how many are on the list now, whether the level uses it or not
 * @param parent closed together with this one
 * @param personal whether CHOSEN is possible
 */
public record FeatureResponse(
        Feature code,
        FeatureLevel level,
        long people,
        @Schema(types = {"string", "null"}) Feature parent,
        boolean personal,
        @Schema(
                        types = {"string", "null"},
                        format = "uuid")
                UUID updatedBy,
        Instant updatedAt) {}
