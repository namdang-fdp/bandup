package com.bandup.modules.control.dto.request;

import com.bandup.modules.control.enumType.Setting;

import jakarta.validation.constraints.NotEmpty;

import java.math.BigDecimal;
import java.util.Map;

/** Null takes a limit away, where that is allowed. What is left out stays as it is. */
public record SaveSettingsRequest(@NotEmpty Map<Setting, BigDecimal> amounts) {}
