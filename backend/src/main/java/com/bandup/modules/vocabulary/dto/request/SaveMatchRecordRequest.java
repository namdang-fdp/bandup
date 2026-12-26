package com.bandup.modules.vocabulary.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import io.swagger.v3.oas.annotations.media.Schema;

public record SaveMatchRecordRequest(
        @NotNull
                @Min(3_000)
                @Max(3_600_000)
                @Schema(
                        description =
                                "How long the whole board took. Nobody finds eight pairs in under three seconds")
                Integer ms) {}
