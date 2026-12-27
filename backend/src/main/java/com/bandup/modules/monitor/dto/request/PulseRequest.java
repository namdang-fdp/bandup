package com.bandup.modules.monitor.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** page is the pattern of the open page, such as /practice/[testId]. */
public record PulseRequest(
        @NotNull @Pattern(regexp = "/[A-Za-z0-9_/\\[\\].-]{0,119}") String page) {}
