package com.bandup.modules.community.dto.request;

import com.bandup.modules.community.enumType.PostStatus;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import io.swagger.v3.oas.annotations.Parameter;

/** Query string of the lists for authors and reviewers. */
public record ListMyPostsRequest(
        PostStatus status,
        @Parameter(description = "Part of the title, in any case; for reviewers")
                @Size(max = 150)
                @Pattern(regexp = "[^\\p{Cntrl}\\p{Cs}]*")
                String title,
        @Parameter(description = "First page is 0; default 0") @Min(0) @Max(100_000) Integer page,
        @Parameter(description = "Default 20") @Min(1) @Max(50) Integer size) {
    public ListMyPostsRequest {
        title = title == null ? "" : title.strip();
        page = page == null ? 0 : page;
        size = size == null ? 20 : size;
    }
}
