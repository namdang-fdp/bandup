package com.bandup.modules.community.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

import io.swagger.v3.oas.annotations.Parameter;

/** Query string of the public list. */
public record ListPostsRequest(
        @Parameter(description = "Address of a tag")
                @Size(max = 100)
                @Pattern(regexp = "[a-z0-9-]*")
                String tag,
        @Parameter(description = "Words that must all be in the article, with or without accents")
                @Size(max = 100)
                @Pattern(regexp = "[^\\p{Cntrl}\\p{Cs}]*")
                String q,
        @Parameter(description = "Only articles of this author") UUID authorId,
        @Parameter(description = "true: only featured ones; false: only the others")
                Boolean featured,
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 12") @Min(1) @Max(50) Integer size) {
    public ListPostsRequest {
        tag = tag == null || tag.isEmpty() ? null : tag;
        q = q == null ? "" : q;
        page = page == null ? 0 : page;
        size = size == null ? 12 : size;
    }
}
