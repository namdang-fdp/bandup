package com.bandup.modules.vocabulary.dto.request;

import com.bandup.modules.vocabulary.enumType.WordFilter;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.Objects;

import io.swagger.v3.oas.annotations.Parameter;

public record ListWordsRequest(
        @Parameter(description = "Part of the word or its meaning, in any case")
                @Size(max = 200)
                @Pattern(regexp = VocabItemRequest.TEXT)
                String query,
        @Parameter(
                        description =
                                "Default ALL. DUE is due today, HARD was wrong last time or forgotten twice")
                WordFilter filter,
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(100) Integer size) {
    public ListWordsRequest {
        query = Objects.requireNonNullElse(VocabItemRequest.strip(query), "");
        filter = filter == null ? WordFilter.ALL : filter;
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
