package com.bandup.modules.identity.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record UpdateUiLocaleRequest(@NotNull @Pattern(regexp = "vi|en") String uiLocale) {}
