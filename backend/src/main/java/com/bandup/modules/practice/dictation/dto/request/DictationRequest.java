package com.bandup.modules.practice.dictation.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.media.Schema;

public record DictationRequest(
        @NotNull
                @Size(max = 2000)
                @Pattern(regexp = "[^\\x00\\p{Cs}]*")
                @Schema(description = "What the learner heard; empty to give up and see it")
                String text) {}
