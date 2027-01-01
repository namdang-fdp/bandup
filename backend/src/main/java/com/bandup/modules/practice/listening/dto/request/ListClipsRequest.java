package com.bandup.modules.practice.listening.dto.request;

import com.bandup.modules.practice.listening.enumType.ClipSource;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;

import io.swagger.v3.oas.annotations.Parameter;

/** Query string of the library. */
public record ListClipsRequest(
        ClipSource source,
        @Parameter(
                        description =
                                "The kind of a lesson, such as IDIOM, or the subject of a part of a test, such as NATURE")
                @Pattern(regexp = "[A-Z_]{1,30}")
                String topic,
        @Parameter(description = "Only lessons have one: A2, B1, B2 or C1")
                @Pattern(regexp = "[A-C][12]")
                String level,
        @Parameter(description = "True: only clips I practised, the latest first")
                Boolean practised,
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(100) Integer size) {
    public ListClipsRequest {
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
