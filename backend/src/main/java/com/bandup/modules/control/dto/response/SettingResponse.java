package com.bandup.modules.control.dto.response;

import com.bandup.modules.control.enumType.Setting;

import java.math.BigDecimal;
import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

public record SettingResponse(
        Setting code,
        @Schema(types = {"number", "null"}) BigDecimal amount,
        int min,
        int max,
        boolean whole,
        boolean optional,
        Instant updatedAt) {}
