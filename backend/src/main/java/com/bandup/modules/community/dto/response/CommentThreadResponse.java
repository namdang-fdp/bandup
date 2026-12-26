package com.bandup.modules.community.dto.response;

import java.util.List;

import io.swagger.v3.oas.annotations.media.Schema;

/** One page of comments with what the reader may do there. */
public record CommentThreadResponse(
        @Schema(description = "Whether the reader may write here now") boolean open,
        @Schema(description = "Below a test: the parts the reader submitted; the others stay out")
                List<String> partCodes,
        List<CommentResponse> comments,
        @Schema(description = "Comments on all pages, without answers") long total) {}
