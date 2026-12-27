package com.bandup.modules.content.catalog.dto.request;

import com.bandup.modules.content.catalog.enumType.ExamCode;
import com.bandup.modules.content.catalog.enumType.Skill;
import com.bandup.modules.content.catalog.enumType.TestDifficulty;
import com.bandup.modules.content.catalog.enumType.TestKind;
import com.bandup.modules.content.catalog.enumType.TestTopic;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.Parameter;

/** Query string of the catalog. */
public record ListTestsRequest(
        ExamCode examCode,
        TestKind kind,
        @Parameter(description = "Tests with at least one part of this skill") Skill skill,
        TestTopic topic,
        TestDifficulty difficulty,
        @Parameter(description = "Part of the title, in any case")
                @Size(max = 200)
                @Pattern(regexp = "\\P{Cntrl}*")
                String title,
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(100) Integer size) {
    public ListTestsRequest {
        title = title == null ? "" : title.strip();
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
