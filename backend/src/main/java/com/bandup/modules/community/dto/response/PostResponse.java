package com.bandup.modules.community.dto.response;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** A public article. Nothing in it depends on who asks. */
public record PostResponse(
        PostSummaryResponse summary,
        RichNodeResponse content,
        @Schema(description = "Every picture the text shows") List<PostPictureResponse> pictures,
        @Schema(description = "People who opened it, each counted once a day") long viewCount,
        PostReactionsResponse reactions,
        @Schema(description = "Up to three articles with the same tags")
                List<PostSummaryResponse> related) {}
