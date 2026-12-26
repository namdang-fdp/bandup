package com.bandup.modules.content.generation.dto.request;

import com.bandup.modules.content.catalog.enumType.ExamCode;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Query string for choosing samples. */
public record ListSamplesRequest(
        @NotNull ExamCode examCode,
        @NotNull @Size(max = 60) String partCode,
        @Size(max = 200) @Pattern(regexp = "\\P{Cntrl}*") String title) {
    public ListSamplesRequest {
        title = title == null ? "" : title.strip();
    }
}
