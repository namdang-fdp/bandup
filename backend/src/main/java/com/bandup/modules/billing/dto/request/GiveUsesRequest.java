package com.bandup.modules.billing.dto.request;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;

import io.swagger.v3.oas.annotations.media.Schema;

/** Without an end the uses wait until they are taken. */
public record GiveUsesRequest(
        @NotNull
                @Pattern(
                        regexp =
                                "AI_WRITING_GRADING|AI_SPEAKING_LIVE|SPEAKING_FAST_PASS|AI_TEST_IMPORT")
                @Schema(example = "AI_WRITING_GRADING")
                String feature,
        @NotNull @Min(1) @Max(1000) Integer uses,
        @Future Instant endsAt,
        @Size(max = 200) String note) {}
